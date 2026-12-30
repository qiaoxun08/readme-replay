#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { encodeGifWithBudget, encodeLaunchVideo, encodeWebp } from '../src/encoder.mjs';
import { buildMarkdownSnippet, updateReadmeBlock } from '../src/markdown.mjs';
import { recordReplay } from '../src/recorder.mjs';
import { formatBytes } from '../src/size.mjs';
import { validateSpec } from '../src/spec.mjs';

function resolveOutputPath(baseDir, rawPath, label) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) throw new Error(`${label} path must be a non-empty string.`);
  if (isAbsolute(rawPath)) throw new Error(`${label} path must be relative to the project directory.`);
  const target = resolve(baseDir, rawPath);
  const rel = relative(resolve(baseDir), target);
  if (!rel || rel === '..' || rel.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)) {
    throw new Error(`${label} path escapes the project directory: ${rawPath}`);
  }
  return target;
}

const VERSION = '0.1.0';
const USAGE = `readme-replay v${VERSION}
Deterministic virtual-clock Playwright demo recorder with GIF size budgets & optional launch MP4.

Usage:
  readme-replay <url-or-html> [--out ./readme-replay-out] [--click <sel>]... [--caption <text>]
                              [--width 820] [--max-size 500KB] [--fps 10] [--video] [--webp] [--json]
  readme-replay record <spec.json> [--strict] [--video] [--webp] [--update-readme README.md] [--allow-host host] [--json]
  readme-replay check <spec.json> [--strict] [--json]
  readme-replay demo [--out ./readme-replay-demo] [--video]
  readme-replay init [--out replay.json]
  readme-replay --help | --version
`;

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      positionals.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      flags[key] = true;
    } else if (flags[key] === undefined) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = Array.isArray(flags[key]) ? [...flags[key], next] : [flags[key], next];
      i += 1;
    }
  }
  return { command: positionals[0], positionals, flags };
}

function asArray(val) {
  if (val === undefined || val === true) return [];
  return Array.isArray(val) ? val : [val];
}

async function runSpecObject(spec, { baseDir, outputBaseDir = baseDir, checkOnly = false, strict = false, includeVideo = false, includeWebp = false, updateReadme = null, allowHosts = [] }) {
  if (strict) spec.output.autoFit = false;
  const framesDir = mkdtempSync(join(tmpdir(), 'readme-replay-frames-'));
  const checkOut = checkOnly ? mkdtempSync(join(tmpdir(), 'readme-replay-check-')) : null;
  try {
    const { frameCount } = await recordReplay(spec, { baseDir, framesDir, allowHosts });
    const gifPath = checkOnly ? join(checkOut, 'demo.gif') : resolveOutputPath(outputBaseDir, spec.output.gif, 'GIF');
    const gif = encodeGifWithBudget({
      framesDir,
      fps: spec.fps,
      width: spec.output.width,
      outPath: gifPath,
      maxBytes: spec.output.maxBytes,
      autoFit: spec.output.autoFit,
    });

    let poster = null;
    if (!checkOnly && spec.output.poster) {
      const posterPath = resolveOutputPath(outputBaseDir, spec.output.poster, 'Poster');
      mkdirSync(dirname(posterPath), { recursive: true });
      const idx = Math.max(0, Math.min(frameCount - 1, spec.posterFrame));
      copyFileSync(join(framesDir, `frame-${String(idx).padStart(4, '0')}.png`), posterPath);
      poster = { path: posterPath };
    }

    let webp = null;
    if (!checkOnly && (includeWebp || spec.output.webp)) {
      const webpPath = resolveOutputPath(outputBaseDir, spec.output.webp ?? spec.output.gif.replace(/\.gif$/i, '.webp'), 'WebP');
      webp = encodeWebp({ framesDir, fps: spec.fps, width: spec.output.width, outPath: webpPath });
    }

    let video = null;
    if (!checkOnly && (includeVideo || spec.output.video)) {
      const videoPath = resolveOutputPath(outputBaseDir, spec.output.video ?? spec.output.gif.replace(/\.gif$/i, '.mp4'), 'Video');
      video = await encodeLaunchVideo({
        framesDir,
        fps: spec.fps,
        outPath: videoPath,
        title: spec.output.videoTitle,
        subtitle: spec.output.videoSubtitle,
      });
    }

    const readmePath = typeof updateReadme === 'string' ? resolveOutputPath(baseDir, updateReadme, 'README') : resolve(baseDir, 'README.md');
    const markdown = buildMarkdownSnippet({ gifPath, posterPath: poster?.path ?? null, alt: spec.name, readmePath });
    if (!checkOnly && typeof updateReadme === 'string') {
      updateReadmeBlock(readmePath, markdown);
    }

    return { ok: true, mode: checkOnly ? 'check' : 'record', frames: frameCount, gif, poster, webp, video, markdown };
  } finally {
    rmSync(framesDir, { recursive: true, force: true });
    if (checkOut) rmSync(checkOut, { recursive: true, force: true });
  }
}

function buildZeroConfigSpec(target, flags) {
  const outDir = resolve(typeof flags.out === 'string' ? flags.out : './readme-replay-out');
  const clicks = asArray(flags.click);
  const steps = [];
  if (typeof flags.caption === 'string') {
    steps.push({ action: 'caption', text: flags.caption });
  }
  steps.push({ action: 'capture', frames: 8 });
  if (clicks.length > 0) {
    for (const selector of clicks) {
      steps.push({ action: 'click', selector });
      steps.push({ action: 'capture', frames: 10 });
    }
  } else {
    steps.push({ action: 'scroll', top: 360 });
    steps.push({ action: 'capture', frames: 10 });
    steps.push({ action: 'scroll', top: 0 });
    steps.push({ action: 'capture', frames: 8 });
  }
  return validateSpec({
    name: typeof flags.name === 'string' ? flags.name : 'demo',
    url: /^https?:\/\//i.test(target) || /^file:\/\//i.test(target) ? target : resolve(target),
    viewport: { width: 1080, height: 680 },
    fps: Number(flags.fps ?? 10),
    cursor: clicks.length > 0,
    posterFrame: 1,
    output: {
      gif: 'demo.gif',
      poster: 'cover.png',
      video: flags.video ? 'launch.mp4' : null,
      width: Number(flags.width ?? 820),
      maxBytes: typeof flags['max-size'] === 'string' ? flags['max-size'] : '500KB',
      autoFit: !flags.strict,
      videoTitle: typeof flags.name === 'string' ? flags.name : null,
    },
    steps,
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
    return;
  }
  if (args.includes('--version') || args.includes('-v')) {
    console.log(VERSION);
    return;
  }

  const { command, positionals, flags } = parseArgs(args);

  if (command === 'init') {
    const outPath = resolve(typeof flags.out === 'string' ? flags.out : 'replay.json');
    if (existsSync(outPath)) throw new Error(`Refusing to overwrite existing file: ${outPath}`);
    const template = {
      name: 'my-app demo',
      url: 'http://127.0.0.1:3000',
      viewport: { width: 1080, height: 680 },
      fps: 10,
      cursor: true,
      output: {
        gif: 'assets/demo.gif',
        poster: 'assets/cover.png',
        width: 820,
        maxBytes: '500KB',
        autoFit: true,
      },
      steps: [
        { action: 'assertVisible', selector: 'main' },
        { action: 'caption', text: '1. Start with the real product' },
        { action: 'capture', frames: 12 },
      ],
    };
    writeFileSync(outPath, JSON.stringify(template, null, 2) + '\n', 'utf8');
    console.log(`Created ${outPath}`);
    return;
  }

  if (command === 'demo') {
    const specPath = resolve(import.meta.dirname, '..', 'examples', 'demo.replay.json');
    const baseDir = dirname(specPath);
    const outDir = resolve(typeof flags.out === 'string' ? flags.out : './readme-replay-demo');
    const raw = JSON.parse(readFileSync(specPath, 'utf8'));
    raw.output = {
      ...raw.output,
      gif: 'demo.gif',
      poster: 'cover.png',
      video: flags.video ? 'launch.mp4' : null,
    };
    const spec = validateSpec(raw);
    const result = await runSpecObject(spec, { baseDir, outputBaseDir: outDir, includeVideo: Boolean(flags.video) });
    console.log(`Recorded ${result.frames} frames -> ${result.gif.path} (${formatBytes(result.gif.bytes)} / budget ${formatBytes(result.gif.maxBytes)})`);
    console.log(`Poster -> ${result.poster.path}`);
    if (result.video) console.log(`Launch video -> ${result.video.path} (${formatBytes(result.video.bytes)})`);
    console.log(`\nMarkdown:\n${result.markdown}`);
    return;
  }

  if (command === 'record' || command === 'check') {
    const specPath = positionals[1];
    if (!specPath) throw new Error(`${command} requires a <spec.json> path.`);
    const absSpec = resolve(specPath);
    const spec = validateSpec(JSON.parse(readFileSync(absSpec, 'utf8')));
    const result = await runSpecObject(spec, {
      baseDir: dirname(absSpec),
      checkOnly: command === 'check',
      strict: Boolean(flags.strict),
      includeVideo: Boolean(flags.video),
      includeWebp: Boolean(flags.webp),
      updateReadme: flags['update-readme'] ?? null,
      allowHosts: asArray(flags['allow-host']),
    });
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`PASS  ${result.mode} · ${result.frames} frames`);
      console.log(`  GIF   : ${result.gif.path} (${formatBytes(result.gif.bytes)} / ${formatBytes(result.gif.maxBytes)})`);
      if (result.poster) console.log(`  Poster: ${result.poster.path}`);
      if (result.webp) console.log(`  WebP  : ${result.webp.path} (${formatBytes(result.webp.bytes)})`);
      if (result.video) console.log(`  MP4   : ${result.video.path} (${formatBytes(result.video.bytes)})`);
    }
    return;
  }

  // Zero-config mode: readme-replay <url-or-html> [flags]
  if (/^https?:\/\//i.test(command) || /^file:\/\//i.test(command) || existsSync(resolve(command))) {
    const spec = buildZeroConfigSpec(command, flags);
    const result = await runSpecObject(spec, {
      baseDir: process.cwd(),
      outputBaseDir: resolve(typeof flags.out === 'string' ? flags.out : './readme-replay-out'),
      allowHosts: asArray(flags['allow-host']),
      strict: Boolean(flags.strict),
      includeVideo: Boolean(flags.video),
      includeWebp: Boolean(flags.webp),
    });
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`PASS  zero-config · ${result.frames} frames`);
      console.log(`  GIF   : ${result.gif.path} (${formatBytes(result.gif.bytes)} / ${formatBytes(result.gif.maxBytes)})`);
      if (result.poster) console.log(`  Poster: ${result.poster.path}`);
      if (result.video) console.log(`  MP4   : ${result.video.path} (${formatBytes(result.video.bytes)})`);
      console.log(`\nMarkdown:\n${result.markdown}`);
    }
    return;
  }

  throw new Error(`Unknown command or target: ${command}\n\n${USAGE}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = error?.code === 'DRIFT_ERROR' || error?.code === 'BUDGET_EXCEEDED' ? 1 : 2;
});
