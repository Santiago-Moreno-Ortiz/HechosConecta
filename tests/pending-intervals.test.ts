import { describe, expect, it } from "vitest";
import { PendingIntervals } from "../src/modules/learning/pending-intervals";

describe("intervalos pendientes de confirmación", () => {
  it("conserva y confirma más de 128 fragmentos en lotes acotados", () => {
    const queue = new PendingIntervals(500);
    const played = Array.from({ length: 200 }, (_, index) => ({ start: index * 2, end: index * 2 + 1 }));
    queue.observe(played);
    const first = queue.batch();
    expect(first).toHaveLength(128);
    expect(queue.batch()).toEqual(first); // Reintento tras fallo: nada se confirma prematuramente.
    queue.acknowledge(first);
    expect(queue.batch()).toHaveLength(72);
    queue.observe(played);
    expect(queue.batch()).toHaveLength(72); // La nueva instantánea no duplica lo confirmado.
    queue.acknowledge(queue.batch());
    expect(queue.count).toBe(0);
    queue.observe(played);
    expect(queue.count).toBe(0);
  });
  it("conserva la parte nueva de un intervalo que crece durante la petición", () => {
    const queue = new PendingIntervals(30);
    queue.observe([{ start: 0, end: 5 }]);
    const inFlight = queue.batch();
    queue.observe([{ start: 0, end: 9 }]);
    queue.acknowledge(inFlight);
    expect(queue.batch()).toEqual([{ start: 5, end: 9 }]);
  });
  it("reintenta una desconexión simulada sin perder lotes", async () => {
    const queue = new PendingIntervals(500);
    const played = Array.from({ length: 200 }, (_, index) => ({ start: index * 2, end: index * 2 + 1 }));
    queue.observe(played);
    let offline = true;
    const received: typeof played = [];
    async function send() {
      const batch = queue.batch();
      if (offline) throw new Error("Sin conexión");
      received.push(...batch);
      queue.acknowledge(batch);
    }
    await expect(send()).rejects.toThrow("Sin conexión");
    expect(queue.count).toBe(200);
    offline = false;
    while (queue.count) await send();
    expect(received).toEqual(played);
  });
  it("rechaza datos inválidos sin borrar lo pendiente", () => {
    const queue = new PendingIntervals(10);
    queue.observe([{ start: 0, end: 1 }]);
    expect(() => queue.observe([{ start: -1, end: 2 }])).toThrow();
    expect(queue.batch()).toEqual([{ start: 0, end: 1 }]);
  });
});
