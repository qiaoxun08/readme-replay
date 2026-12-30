import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { renderTitleCard } from './recorder.mjs';
import { BudgetExceededError } from './spec.mjs';

function assertFrameSequence(framesDir) {
  const names = readdirSync(framesDir).filter(name => /^frame-\d{4}\.png$/.test(name)).sort();
  if (!names.length) throw new Error(`No frame sequence found in ${framesDir}`);
  names.forEach((name, index) => {
    if (name !== `frame-${String(index).padStart(4, '0')}.png`) {
      throw new Error(`Frame sequence is not contiguous in ${framesDir}: ${name}`);
    }
  });
}

const FIT_LADDER = [
  { scaleFactor: 1.0, maxColors: 192 },
  { scaleFactor: 0.9, maxColors: 128 },
  { scaleFactor: 0.8, maxColors: 96 },
  { scaleFactor: 0.7, maxColors: 64 },
  { scaleFactor: 0.6, maxColors: 48 },
];

export function assertFfmpegAvailable() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  } catch {
    throw new Error(
      'FFmpeg not found on PATH. Install it via "brew install ffmpeg" (macOS) or "sudo apt-get install ffmpeg" (Ubuntu/Debian).',
    );
  }
}

export function encodeGifWithBudget({ framesDir, fps, width, outPath, maxBytes, autoFit = true }) {
  assertFfmpegAvailable();
  assertFrameSequence(framesDir);
  mkdirSync(dirname(outPath), { recursive: true });
  const inputPattern = join(framesDir, 'frame-%04d.png');
  const attempts = autoFit ? FIT_LADDER : [FIT_LADDER[0]];

  let lastBytes = 0;
  let usedProfile = attempts[0];

  for (const profile of attempts) {
    const targetWidth = Math.max(320, Math.round((width * profile.scaleFactor) / 2) * 2);
    const filter = `scale=${targetWidth}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=${profile.maxColors}:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
    execFileSync(
      'ffmpeg',
      [
        '-loglevel', 'error',
        '-y',
        '-framerate', String(fps),
        '-i', inputPattern,
        '-vf', filter,
        '-loop', '0',
        outPath,
      ],
      { stdio: 'pipe' },
    );

    lastBytes = statSync(outPath).size;
    usedProfile = { ...profile, targetWidth };
    if (lastBytes <= maxBytes) {
      return { path: outPath, bytes: lastBytes, maxBytes, withinBudget: true, profile: usedProfile };
    }
  }

  throw new BudgetExceededError(lastBytes, maxBytes, outPath);
}

export function encodeWebp({ framesDir, fps, width, outPath }) {
  assertFrameSequence(framesDir);
  mkdirSync(dirname(outPath), { recursive: true });
  const evenW = Math.max(320, Math.round(width / 2) * 2);
  execFileSync(
    'ffmpeg',
    [
      '-loglevel', 'error',
      '-y',
      '-framerate', String(fps),
      '-i', join(framesDir, 'frame-%04d.png'),
      '-vf', `scale=${evenW}:-1:flags=lanczos`,
      '-c:v', 'libwebp',
      '-lossless', '0',
      '-q:v', '75',
      '-loop', '0',
      outPath,
    ],
    { stdio: 'pipe' },
  );
  return { path: outPath, bytes: statSync(outPath).size };
}

export async function encodeLaunchVideo({
  framesDir,
  fps,
  outPath,
  title = null,
  subtitle = null,
  videoWidth = 1280,
  videoHeight = 720,
}) {
  assertFrameSequence(framesDir);
  mkdirSync(dirname(outPath), { recursive: true });
  const inputPattern = join(framesDir, 'frame-%04d.png');

  if (title) {
    const titlePng = join(framesDir, '_title-card.png');
    await renderTitleCard({
      title,
      subtitle: subtitle ?? '',
      width: videoWidth,
      height: videoHeight,
      outPath: titlePng,
    });
    const filter = [
      `[0:v]fps=30,scale=${videoWidth}:${videoHeight}:force_original_aspect_ratio=decrease,pad=${videoWidth}:${videoHeight}:(ow-iw)/2:(oh-ih)/2:#0f172a,setsar=1[title]`,
      `[1:v]fps=30,scale=${videoWidth}:${videoHeight}:force_original_aspect_ratio=decrease,pad=${videoWidth}:${videoHeight}:(ow-iw)/2:(oh-ih)/2:#0f172a,setsar=1[main]`,
      `[title][main]concat=n=2:v=1:a=0,format=yuv420p[out]`,
    ].join(';');
    execFileSync(
      'ffmpeg',
      [
        '-loglevel', 'error',
        '-y',
        '-loop', '1', '-t', '1.2', '-i', titlePng,
        '-framerate', String(fps), '-i', inputPattern,
        '-filter_complex', filter,
        '-map', '[out]',
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '22',
        '-movflags', '+faststart',
        outPath,
      ],
      { stdio: 'pipe' },
    );
  } else {
    execFileSync(
      'ffmpeg',
      [
        '-loglevel', 'error',
        '-y',
        '-framerate', String(fps),
        '-i', inputPattern,
        '-vf', `scale=${videoWidth}:${videoHeight}:force_original_aspect_ratio=decrease,pad=${videoWidth}:${videoHeight}:(ow-iw)/2:(oh-ih)/2:#0f172a,format=yuv420p`,
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '22',
        '-movflags', '+faststart',
        outPath,
      ],
      { stdio: 'pipe' },
    );
  }

  return { path: outPath, bytes: statSync(outPath).size };
}
