import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, normalize, relative, resolve, sep } from 'node:path';

export function resolveConfinedPath(root, rawPath) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) throw new Error('Path must be a non-empty string.');
  if (rawPath.includes('\0')) throw new Error('Path contains a NUL byte.');
  const posixLike = rawPath.replaceAll('\\', '/');
  if (isAbsolute(rawPath) || /^[A-Za-z]:/.test(rawPath) || posixLike.startsWith('/')) {
    throw new Error(`Absolute paths are not allowed: ${rawPath}`);
  }
  const normalized = normalize(posixLike).replaceAll('\\', '/');
  if (normalized === '..' || normalized.startsWith('../') || normalized.includes('/../')) {
    throw new Error(`Parent traversal is not allowed: ${rawPath}`);
  }
  const rootResolved = resolve(root);
  const candidate = resolve(rootResolved, normalized);
  const rel = relative(rootResolved, candidate);
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error(`Path escapes its root: ${rawPath}`);
  if (!existsSync(rootResolved)) return { fullPath: candidate, normalized: rel.split(sep).join('/') };

  const rootReal = realpathSync(rootResolved);
  let existing = existsSync(candidate) ? candidate : dirname(candidate);
  const missing = [];
  while (!existsSync(existing)) {
    missing.unshift(basename(existing));
    const parent = dirname(existing);
    if (parent === existing) break;
    existing = parent;
  }
  const existingReal = realpathSync(existing);
  const existingRel = relative(rootReal, existingReal);
  if (!existingRel || existingRel === '..' || existingRel.startsWith(`..${sep}`) || isAbsolute(existingRel)) {
    throw new Error(`Symlink escapes its root: ${rawPath}`);
  }
  const fullPath = resolve(existingReal, ...missing);
  const fullRel = relative(rootReal, fullPath);
  if (!fullRel || fullRel === '..' || fullRel.startsWith(`..${sep}`) || isAbsolute(fullRel)) throw new Error(`Path escapes its root: ${rawPath}`);
  return { fullPath, normalized: rel.split(sep).join('/') };
}
