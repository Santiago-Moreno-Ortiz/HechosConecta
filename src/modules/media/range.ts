export function byteRange(header: string | null, size: number): { start: number; end: number } | null | false {
  if (header === null) return null;
  const match = /^bytes=(\d{0,20})-(\d{0,20})$/i.exec(header.trim());
  if (!match || size <= 0 || !match[1] && !match[2]) return false;
  const last = BigInt(size - 1);
  if (!match[1]) {
    const suffix = BigInt(match[2]);
    if (suffix === 0n) return false;
    return { start: suffix > last ? 0 : size - Number(suffix), end: size - 1 };
  }
  const start = BigInt(match[1]);
  const end = match[2] ? BigInt(match[2]) : last;
  if (start > last || end < start) return false;
  return { start: Number(start), end: Number(end > last ? last : end) };
}
