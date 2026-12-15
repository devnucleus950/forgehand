// Keeps the END of the text: for command output, errors and results are
// at the bottom, so that is the part the model needs.
export function truncateTail(text: string, maxLines = 2000, maxBytes = 50_000): string {
  const lines = text.split("\n");
  const totalLines = lines.length;
  const totalBytes = Buffer.byteLength(text);
  if (totalLines <= maxLines && totalBytes <= maxBytes) return text;

  let kept = lines.slice(-maxLines).join("\n");
  if (Buffer.byteLength(kept) > maxBytes) {
    // Cut on bytes, then drop a character that may have been split in half.
    kept = Buffer.from(kept).subarray(-maxBytes).toString("utf8").replace(/^�+/, "");
  }

  const keptLines = kept.split("\n").length;
  const header =
    keptLines < totalLines
      ? `[truncated: showing last ${keptLines} of ${totalLines} lines]`
      : `[truncated: showing last ${Buffer.byteLength(kept)} of ${totalBytes} bytes]`;
  return `${header}\n${kept}`;
}
