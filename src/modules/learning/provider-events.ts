import type { Interval } from "./progress";
export type PlaybackEvent = { type: "play" | "pause" | "progress" | "ended"; position: number; duration: number; played: Interval[] };

function validate(type: PlaybackEvent["type"], position: number, duration: number, played: Interval[]): PlaybackEvent | null {
  if (!Number.isFinite(duration) || duration <= 0 || duration > 28800 || !Number.isFinite(position) || position < 0 || position > duration || played.length > 10000) return null;
  if (played.some(part => !Number.isFinite(part.start) || !Number.isFinite(part.end) || part.start < 0 || part.end <= part.start || part.end > duration)) return null;
  return { type, position, duration, played };
}
/** YouTube state changes do not prove the intervening path; never infer played intervals. */
export function youtubeEvent(state: number, position: number, duration: number): PlaybackEvent | null {
  const type = state === 1 ? "play" : state === 2 ? "pause" : state === 0 ? "ended" : state === -2 ? "progress" : null;
  return type ? validate(type, position, duration, []) : null;
}
/** Vimeo ranges originate from the SDK; their duration is not independently verified. */
export function vimeoEvent(event: string, position: number, duration: number, played: Interval[]): PlaybackEvent | null {
  const type = event === "play" ? "play" : event === "pause" ? "pause" : event === "ended" ? "ended" : ["timeupdate", "seeked", "playbackratechange"].includes(event) ? "progress" : null;
  return type ? validate(type, position, duration, played) : null;
}
