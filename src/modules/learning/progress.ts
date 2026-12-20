export type Interval = { start: number; end: number };

/** Merge already validated intervals in seconds without counting overlapping playback twice. */
export function mergeIntervals(intervals: Interval[], duration: number): Interval[] {
  if (!Number.isFinite(duration) || duration <= 0 || intervals.length > 10000) throw new Error("Duración o intervalos inválidos.");
  const sorted = intervals.map(({ start, end }) => {
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end > duration) throw new Error("Intervalo inválido.");
    return { start, end };
  }).sort ( (a, b) => a.start - b.start );
  const merged: Interval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end);
    else merged.push(interval);
  }
  return merged;
}

export function playbackCoverage(intervals: Interval[], duration: number) {
  const merged = mergeIntervals(intervals, duration);
  const covered = merged.reduce((sum, part) => sum + part.end - part.start, 0);
  const finalTolerance = Math.min(2, duration * 0.01);
  const includesEnd = merged.some(part => part.end >= duration - finalTolerance);
  return { intervals: merged, covered, percent: covered * 100 / duration, complete: covered >= duration * 0.95 && includesEnd };
}
