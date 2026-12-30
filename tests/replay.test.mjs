import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { encodeGifWithBudget, encodeLaunchVideo } from '../src/encoder.mjs';
import { buildMarkdownSnippet, END_MARKER, START_MARKER, updateReadmeBlock } from '../src/markdown.mjs';
import { resolveConfinedPath } from '../src/paths.mjs';
import { recordReplay, resolveTarget } from '../src/recorder.mjs';
import { formatBytes, parseByteSize } from '../src/size.mjs';
import { BudgetExceededError, ReplayDriftError, validateSpec } from '../src/spec.mjs';

const BIN = resolve(import.meta.dirname, '..', 'bin', 'readme-replay.mjs');
const DEMO_SPEC = resolve(import.meta.dirname, '..', 'examples', 'demo.replay.json');
const DEMO_APP = resolve(import.meta.dirname, '..', 'examples', 'demo-app.html');
const DEMO_DIR = resolve(import.meta.dirname, '..', 'examples');

test('parseByteSize and formatBytes handle units accurately', () => {
  assert.equal(parseByteSize('500KB'), 500_000);
  assert.equal(parseByteSize('1.5MB'), 1_500_000);
  assert.equal(parseByteSize('2KiB'), 2048);
  assert.equal(parseByteSize(1234), 1234);
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(123_400), '123.4 KB');
  assert.throws(() => parseByteSize('bogus'));
});

test('size and spec validation reject ambiguous or unbounded values', () => {
  assert.throws(() => parseByteSize('0'), /Invalid byte size/);
  assert.throws(() => parseByteSize('1.2.3'), /Invalid byte size format/);
  assert.throws(() => validateSpec({ steps: [{ action: 'capture', frames: 1 }], output: { width: Number.NaN } }), /Output width/);
  assert.throws(() => validateSpec({ steps: [{ action: 'capture', frames: 1 }], output: { maxBytes: '0' } }), /maxBytes/);
  assert.throws(() => validateSpec({ steps: [{ action: 'capture', frames: 1 }], posterFrame: 1.5 }), /posterFrame/);
});

test('target resolution blocks remote hosts and local path escapes', () => {
  assert.throws(() => resolveTarget('https://example.org/', DEMO_DIR), /not allowed/);
  assert.equal(resolveTarget('https://127.0.0.1:3000/', DEMO_DIR), 'https://127.0.0.1:3000/');
  assert.throws(() => resolveTarget('../outside.html', DEMO_DIR), /Parent traversal/);
});

test('resolveConfinedPath handles root-level outputs, serveDir ".", and symlink escapes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rr-paths-'));
  try {
    const root = join(dir, 'root');
    const outside = join(dir, 'outside');
    mkdirSync(root, { recursive: true });
    mkdirSync(outside, { recursive: true });
    symlinkSync(outside, join(root, 'out-link'));
    symlinkSync(join(outside, 'missing.gif'), join(root, 'dangling.gif'));

    assert.equal(resolveConfinedPath(root, 'new-output.gif').normalized, 'new-output.gif');
    assert.ok(resolveConfinedPath(root, 'new-output.gif').fullPath.endsWith('new-output.gif'));
    assert.equal(resolveConfinedPath(root, '.', { allowRoot: true }).normalized, '');
    assert.throws(() => resolveConfinedPath(root, 'out-link/escape.gif'), /Symlink escapes/);
    assert.throws(() => resolveConfinedPath(root, 'dangling.gif'), /Dangling symlink/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validateSpec rejects unknown actions and missing selectors', () => {
  assert.throws(() => validateSpec({ steps: [] }));
  assert.throws(() => validateSpec({ steps: [{ action: 'nope' }] }));
  assert.throws(() => validateSpec({ steps: [{ action: 'click' }] }));
});

test('markdown snippets escape hostile alt text and comments', () => {
  const markdown = buildMarkdownSnippet({
    gifPath: join('/tmp', 'demo.gif'),
    posterPath: join('/tmp', 'cover.png'),
    alt: 'demo](evil) `-->',
    readmePath: join('/tmp', 'README.md'),
  });
  assert.doesNotMatch(markdown, /!\[[^\]]*\]\(evil/);
  assert.match(markdown, /--&gt;/);
  assert.equal(markdown.match(/-->/g)?.length, 1);
});

test('updateReadmeBlock replaces content strictly between markers', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rr-md-'));
  try {
    const readme = join(dir, 'README.md');
    const gif = join(dir, 'assets', 'demo.gif');
    const poster = join(dir, 'assets', 'cover.png');
    writeFileSync(readme, `# Title\n\n${START_MARKER}\nold\n${END_MARKER}\n\nFooter\n`);
    const snippet = buildMarkdownSnippet({ gifPath: gif, posterPath: poster, alt: 'App demo', readmePath: readme });
    const res = updateReadmeBlock(readme, snippet);
    assert.equal(res.updated, true);
    const updated = readFileSync(readme, 'utf8');
    assert.match(updated, /!\[App demo\]\(assets\/demo\.gif\)/);
    assert.match(updated, /Footer/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('recordReplay refuses a stale frames directory', async () => {
  const framesDir = mkdtempSync(join(tmpdir(), 'rr-stale-'));
  try {
    writeFileSync(join(framesDir, 'frame-9999.png'), 'stale');
    await assert.rejects(
      () => recordReplay(validateSpec({ steps: [{ action: 'capture', frames: 1 }] }), { baseDir: DEMO_DIR, framesDir }),
      /must be empty/,
    );
  } finally {
    rmSync(framesDir, { recursive: true, force: true });
  }
});

test('recordReplay + encodeGifWithBudget + encodeLaunchVideo produce budget-compliant GIF and valid MP4', async () => {
  const outDir = mkdtempSync(join(tmpdir(), 'rr-e2e-'));
  const framesDir = join(outDir, 'frames');
  try {
    const spec = validateSpec(JSON.parse(readFileSync(DEMO_SPEC, 'utf8')));
    const rec = await recordReplay(spec, { baseDir: DEMO_DIR, framesDir });
    assert.ok(rec.frameCount >= 20);

    const gifOut = join(outDir, 'demo.gif');
    const gif = encodeGifWithBudget({
      framesDir,
      fps: spec.fps,
      width: spec.output.width,
      outPath: gifOut,
      maxBytes: spec.output.maxBytes,
      autoFit: true,
    });
    assert.equal(gif.withinBudget, true);
    assert.ok(gif.bytes <= spec.output.maxBytes);
    assert.equal(readFileSync(gifOut).subarray(0, 3).toString('ascii'), 'GIF');

    const mp4Out = join(outDir, 'launch.mp4');
    const video = await encodeLaunchVideo({
      framesDir,
      fps: spec.fps,
      outPath: mp4Out,
      title: 'readme-replay',
      subtitle: 'Test launch card',
    });
    assert.ok(existsSync(mp4Out));
    assert.ok(video.bytes > 10_000);
    assert.equal(statSync(mp4Out).isFile(), true);

    // Strict impossible budget must throw BudgetExceededError.
    assert.throws(
      () =>
        encodeGifWithBudget({
          framesDir,
          fps: spec.fps,
          width: spec.output.width,
          outPath: join(outDir, 'tiny.gif'),
          maxBytes: 1024,
          autoFit: false,
        }),
      (err) => err instanceof BudgetExceededError && err.code === 'BUDGET_EXCEEDED',
    );
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test('missing selector triggers ReplayDriftError with step metadata', async () => {
  const framesDir = mkdtempSync(join(tmpdir(), 'rr-drift-'));
  try {
    const spec = validateSpec({
      name: 'drift-test',
      url: './demo-app.html',
      steps: [
        { action: 'assertVisible', selector: '.shell' },
        { action: 'click', selector: '#renamed-missing-button', timeoutMs: 300 },
      ],
    });
    await assert.rejects(
      () => recordReplay(spec, { baseDir: DEMO_DIR, framesDir }),
      (err) => err instanceof ReplayDriftError && err.code === 'DRIFT_ERROR' && err.stepIndex === 1,
    );
  } finally {
    rmSync(framesDir, { recursive: true, force: true });
  }
});

test('zero-config CLI records local HTML directly to --out without a manifest', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'rr-zero-'));
  try {
    const out = execFileSync(
      process.execPath,
      [BIN, DEMO_APP, '--out', outDir, '--click', '#btn-theme', '--max-size', '500KB'],
      { encoding: 'utf8' },
    );
    assert.match(out, /PASS  zero-config/);
    assert.ok(existsSync(join(outDir, 'demo.gif')));
    assert.ok(existsSync(join(outDir, 'cover.png')));
    assert.ok(statSync(join(outDir, 'demo.gif')).size <= 500_000);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});
