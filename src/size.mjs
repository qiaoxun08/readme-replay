export function parseByteSize(input) {
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input <= 0) throw new Error(`Invalid byte size: ${String(input)}`);
    return Math.round(input);
  }
  if (typeof input !== 'string') throw new Error(`Invalid byte size: ${String(input)}`);
  const match = input.trim().match(/^(\d+(?:\.\d+)?)\s*(B|KB|KiB|MB|MiB)?$/i);
  if (!match) throw new Error(`Invalid byte size format: "${input}". Use e.g. 500KB, 1.2MB, or 512000.`);
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`Invalid byte size: ${input}`);
  const unit = (match[2] ?? 'B').toLowerCase();
  const mult = unit === 'b' ? 1 : unit === 'kb' ? 1000 : unit === 'kib' ? 1024 : unit === 'mb' ? 1_000_000 : 1024 * 1024;
  return Math.round(value * mult);
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) throw new Error(`Invalid byte count: ${String(bytes)}`);
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(1)} KB`;
  return `${(bytes / 1_000_000).toFixed(2)} MB`;
}
