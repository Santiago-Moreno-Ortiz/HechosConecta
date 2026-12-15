import "dotenv/config";
import { afterAll, expect, it } from "vitest";
import { database, pingDatabase } from "../src/lib/database";
import { initialSettings } from "../src/modules/settings/defaults";
import { isReady } from "../src/modules/health/readiness";

afterAll(async () => { await database().$disconnect(); });

it("consulta PostgreSQL y recupera la configuración única", async () => {
  expect(await isReady(pingDatabase)).toBe(true);
  const rows = await database().siteSettings.findMany();
  expect(rows).toHaveLength(1);
  expect(rows[0].id).toBe(initialSettings.id);
  expect(rows[0].platformName.length).toBeGreaterThan(0);
});
