import { describe, expect, it, vi } from "vitest";
import { requireAdmin, requireParticipant } from "../src/modules/auth/access";
import type { Store } from "../src/modules/auth/engine";

vi.mock("../src/modules/auth/engine", () => ({
  engine: () => ({ api: { getSession: async () => ({ user: { id: "ficticio" } }) } }),
}));

function store(role: string, extra: object = {}) {
  return { user: { findUnique: async () => ({ id: "ficticio", role, banned: false, temporaryUntil: null, ...extra }) } } as unknown as Store;
}

describe("autorización de roles en servidor", () => {
  const headers = new Headers();
  it("permite USER en operaciones personales y rechaza ADMIN", async () => {
    await expect(requireParticipant(headers, store("user"))).resolves.toMatchObject({ role: "user" });
    await expect(requireParticipant(headers, store("admin"))).rejects.toMatchObject({ status: 403 });
  });
  it("permite ADMIN en operaciones administrativas y rechaza USER", async () => {
    await expect(requireAdmin(headers, store("admin"))).resolves.toMatchObject({ role: "admin" });
    await expect(requireAdmin(headers, store("user"))).rejects.toMatchObject({ status: 403 });
  });
  it("mantiene los bloqueos de cuentas y contraseñas temporales", async () => {
    await expect(requireParticipant(headers, store("user", { banned: true }))).rejects.toMatchObject({ status: 403 });
    await expect(requireAdmin(headers, store("admin", { temporaryUntil: new Date(Date.now() + 60000) }))).rejects.toMatchObject({ status: 403 });
  });
});
