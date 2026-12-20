import { expect, it } from "vitest";
import { vimeoEvent, youtubeEvent } from "../src/modules/learning/provider-events";

it("interpreta estados simulados de YouTube sin inferir reproducción entre saltos", () => {
  expect(youtubeEvent(1, 0, 20)).toMatchObject({ type: "play", played: [] });
  expect(youtubeEvent(2, 19, 20)).toMatchObject({ type: "pause", position: 19, played: [] });
  expect(youtubeEvent(0, 20, 20)).toMatchObject({ type: "ended", played: [] });
  expect(youtubeEvent(3, 2, 20)).toBeNull();
  expect(youtubeEvent(1, 21, 20)).toBeNull();
});

it("traduce eventos simulados de Vimeo y rechaza rangos inválidos", () => {
  const ranges = [{ start: 0, end: 2 }, { start: 17, end: 20 }];
  expect(vimeoEvent("seeked", 17, 20, ranges)).toMatchObject({ type: "progress", played: ranges });
  expect(vimeoEvent("pause", 20, 20, ranges)).toMatchObject({ type: "pause" });
  expect(vimeoEvent("ended", 20, 20, ranges)).toMatchObject({ type: "ended" });
  expect(vimeoEvent("timeupdate", 2, 20, [{ start: 0, end: 21 }])).toBeNull();
  expect(vimeoEvent("error", 2, 20, [])).toBeNull();
});
