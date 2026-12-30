import { parseByteSize } from './size.mjs';

const VALID_ACTIONS = new Set([
  'goto',
  'waitFor',
  'assertText',
  'assertVisible',
  'click',
  'fill',
  'select',
  'press',
  'scroll',
  'setRange',
  'caption',
  'capture',
]);

export class ReplayDriftError extends Error {
  constructor(stepIndex, step, detail) {
    super(`Replay drift at step #${stepIndex} (${step.action}${step.selector ? ` "${step.selector}"` : ''}): ${detail}`);
    this.name = 'ReplayDriftError';
    this.code = 'DRIFT_ERROR';
    this.stepIndex = stepIndex;
    this.step = step;
  }
}

export class BudgetExceededError extends Error {
  constructor(actualBytes, maxBytes, outPath) {
    super(`Output GIF (${actualBytes} bytes) exceeded budget (${maxBytes} bytes): ${outPath}`);
    this.name = 'BudgetExceededError';
    this.code = 'BUDGET_EXCEEDED';
    this.actualBytes = actualBytes;
    this.maxBytes = maxBytes;
  }
}

export function validateSpec(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Replay spec must be a JSON object.');
  if (!Array.isArray(raw.steps) || raw.steps.length === 0) {
    throw new Error('Replay spec requires a non-empty "steps" array.');
  }
  const viewport = {
    width: Number(raw.viewport?.width ?? 1080),
    height: Number(raw.viewport?.height ?? 680),
  };
  if (viewport.width < 240 || viewport.height < 200) {
    throw new Error('Viewport must be at least 240x200.');
  }
  const fps = Math.max(1, Math.min(30, Number(raw.fps ?? 10)));
  const output = {
    gif: raw.output?.gif ?? 'assets/demo.gif',
    poster: raw.output?.poster ?? 'assets/cover.png',
    webp: raw.output?.webp ?? null,
    video: raw.output?.video ?? null,
    width: Number(raw.output?.width ?? 820),
    maxBytes: (() => {
      try {
        return parseByteSize(raw.output?.maxBytes ?? '500KB');
      } catch (error) {
        throw new Error(`Invalid output.maxBytes: ${error instanceof Error ? error.message : String(error)}`);
      }
    })(),
    autoFit: raw.output?.autoFit !== false,
    videoTitle: raw.output?.videoTitle ?? raw.name ?? null,
    videoSubtitle: raw.output?.videoSubtitle ?? null,
  };

  if (!Number.isFinite(output.width) || output.width < 320 || output.width > 7680) {
    throw new Error('Output width must be a finite number between 320 and 7680.');
  }
  if (!Number.isFinite(output.maxBytes) || output.maxBytes <= 0) {
    throw new Error('Output maxBytes must be a positive finite byte budget.');
  }
  if (!Number.isInteger(raw.posterFrame ?? 0) || Number(raw.posterFrame ?? 0) < 0) {
    throw new Error('posterFrame must be a non-negative integer.');
  }

  for (const [idx, step] of raw.steps.entries()) {
    if (!step || typeof step !== 'object' || !VALID_ACTIONS.has(step.action)) {
      throw new Error(`Invalid action at step #${idx}: ${step?.action}`);
    }
    if (['waitFor', 'assertText', 'assertVisible', 'click', 'fill', 'select', 'setRange'].includes(step.action) && !step.selector) {
      throw new Error(`Step #${idx} (${step.action}) requires a "selector".`);
    }
    if (step.action === 'capture' && (!Number.isFinite(Number(step.frames)) || Number(step.frames) < 1)) {
      throw new Error(`Step #${idx} (capture) requires "frames" >= 1.`);
    }
  }

  return {
    name: raw.name ?? 'readme-replay-demo',
    url: raw.url ?? null,
    serveDir: raw.serveDir ?? null,
    clockStart: raw.clockStart ?? '2026-01-01T12:00:00Z',
    cursor: raw.cursor !== false,
    posterFrame: Number(raw.posterFrame ?? 0),
    viewport,
    fps,
    output,
    steps: raw.steps,
  };
}
