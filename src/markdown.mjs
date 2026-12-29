import { readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';

export const START_MARKER = '<!-- readme-replay:start -->';
export const END_MARKER = '<!-- readme-replay:end -->';

function toPosix(fromFile, targetFile) {
  return relative(resolve(fromFile, '..'), resolve(targetFile)).split(sep).join('/');
}

export function buildMarkdownSnippet({ gifPath, posterPath, alt = 'Interactive demo', readmePath = resolve('README.md') }) {
  const gifRel = toPosix(readmePath, gifPath);
  const posterRel = posterPath ? toPosix(readmePath, posterPath) : null;
  const img = `![${alt}](${gifRel})`;
  if (!posterRel) return img;
  return `${img}\n\n<!-- Poster frame: ${posterRel} -->`;
}

export function updateReadmeBlock(readmePath, snippet) {
  const abs = resolve(readmePath);
  const content = readFileSync(abs, 'utf8');
  const startIdx = content.indexOf(START_MARKER);
  const endIdx = content.indexOf(END_MARKER);
  const block = `${START_MARKER}\n${snippet}\n${END_MARKER}`;

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const next = content.slice(0, startIdx) + block + content.slice(endIdx + END_MARKER.length);
    writeFileSync(abs, next, 'utf8');
    return { updated: true, mode: 'replaced' };
  }

  throw new Error(`README markers not found. Add:\n${START_MARKER}\n${END_MARKER}\nto ${abs}`);
}
