import { mergeIntervals, type Interval } from "./progress";

/** Tracks acknowledged and pending playback separately; snapshots may overlap or grow. */
export class PendingIntervals {
  private acknowledged: Interval[] = [];
  private pending: Interval[] = [];
  constructor(private readonly duration: number) {}

  observe(snapshot: Interval[]) {
    const observed = mergeIntervals(snapshot, this.duration);
    const outstanding: Interval[] = [];
    let firstRelevant = 0;
    for (const segment of observed) {
      let cursor = segment.start;
      while (firstRelevant < this.acknowledged.length && this.acknowledged[firstRelevant].end <= cursor) firstRelevant++;
      for (let index = firstRelevant; index < this.acknowledged.length; index++) {
        const saved = this.acknowledged[index];
        if (saved.start >= segment.end) break;
        if (saved.start > cursor) outstanding.push({ start: cursor, end: Math.min(saved.start, segment.end) });
        cursor = Math.max(cursor, saved.end);
        if (cursor >= segment.end) break;
      }
      if (cursor < segment.end) outstanding.push({ start: cursor, end: segment.end });
    }
    const merged: Interval[] = [];
    for (const item of [...this.pending, ...outstanding].sort((a, b) => a.start - b.start)) {
      const last = merged[merged.length - 1];
      if (last && item.start <= last.end) last.end = Math.max(last.end, item.end);
      else merged.push({ ...item });
    }
    if (merged.length > 10000) throw new Error("Demasiados intervalos pendientes.");
    this.pending = merged;
  }

  batch(size = 128) { return this.pending.slice(0, size).map(item => ({ ...item })); }

  acknowledge(batch: Interval[]) {
    this.acknowledged = mergeIntervals([...this.acknowledged, ...batch], this.duration);
    const old = this.pending;
    this.pending = [];
    this.observe(old);
  }

  get count() { return this.pending.length; }
}
