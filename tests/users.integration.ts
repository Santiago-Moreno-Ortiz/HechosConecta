import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
import type { Member } from "../src/modules/users/query";

export function registerManagementTests(
  context: () => {
    cookie: string;
    proof: string;
    memberPassword: string;
    base: string;
  },
) {
  const db = database();
  const original = "panel@example.test",
    changed = "nuevo@example.test";
  let memberSession = "";
  let id = "",
    current = "",
    cookie = "";
  function request(
    path: string,
    method = "GET",
    data?: unknown,
    session = context().cookie,
  ) {
    return fetch(context().base + "/api/admin/users" + path, {
      method,
      headers: {
        origin: context().base,
        cookie: session,
        "content-type":
          typeof data === "string" ? "text/csv" : "application/json",
      },
      body: typeof data === "string" ? data : JSON.stringify(data),
    });
  }
  async function login(email: string, password: string) {
    return fetch(context().base + "/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: context().base },
      body: JSON.stringify({ email, password }),
    });
  }
  it("gestión • permisos, altas, normalización y campos permitidos", async () => {
    expect((await request("", "GET", undefined, "")).status).toBe(401);
    expect((await request("")).status).toBe(200);
    for (const input of [{ email: "x" }, { email: original, role: "admin" }])
      expect((await request("", "POST", input)).status).toBe(400);
    const res = await request("", "POST", {
      email: original.toUpperCase(),
      name: "Perfil ficticio",
    });
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const record = await res.json();
    id = record.id;
    current = record.temporaryPassword;
    expect(record.email).toBe(original);
    expect((await request("", "POST", { email: original })).status).toBe(409);
    const session = await login(original, current);
    cookie = session.headers.getSetCookie()[0].split(";")[0];
    expect((await request("", "GET", undefined, cookie)).status).toBe(403);
    expect((await request("/export", "GET", undefined, cookie)).status).toBe(
      403,
    );
  });
  it("gestión • edición, renovación, reactivación, auditoría y protección administrativa", async () => {
    const admin = await db.user.findFirstOrThrow({ where: { role: "admin" } });
    const proof = { adminPassword: context().proof };
    expect(
      (await request("/" + id, "PATCH", { email: original, name: "Editado" }))
        .status,
    ).toBe(200);
    expect(
      (
        await request("/" + id, "PATCH", {
          email: admin.email,
          name: "Editado",
          ...proof,
        })
      ).status,
    ).toBe(409);
    const newMail = await request("/" + id, "PATCH", {
      email: changed,
      name: "Editado",
      ...proof,
    });
    expect(newMail.status).toBe(200);
    expect(await db.session.count({ where: { userId: id } })).toBe(0);
    const prior = (await newMail.json()).temporaryPassword;
    expect(
      (
        await request("/" + id + "/reset-temporary-password", "POST", {
          adminPassword: "incorrecta",
        })
      ).status,
    ).toBe(403);
    const reset = await request(
      "/" + id + "/reset-temporary-password",
      "POST",
      proof,
    );
    expect(reset.status).toBe(200);
    const regenerated = (await reset.json()).temporaryPassword;
    expect((await login(changed, prior)).status).toBe(401);
    expect((await login(changed, regenerated)).status).toBe(200);
    expect((await request("/" + id + "/deactivate", "POST", {})).status).toBe(
      200,
    );
    expect((await login(changed, regenerated)).status).toBe(401);
    const active = await request("/" + id + "/reactivate", "POST", proof);
    expect(active.status).toBe(200);
    expect(
      (await login(changed, (await active.json()).temporaryPassword)).status,
    ).toBe(200);
    expect((await login(changed, regenerated)).status).toBe(401);
    for (const op of ["deactivate", "reset-temporary-password", "reactivate"])
      expect(
        (
          await request(
            "/" + admin.id + "/" + op,
            "POST",
            op === "deactivate" ? {} : proof,
          )
        ).status,
      ).toBe(403);
    expect(
      (
        await request("/" + admin.id, "PATCH", {
          email: changed,
          name: "Editado",
        })
      ).status,
    ).toBe(403);
    expect((await request("/" + id, "DELETE")).status).toBe(405);
    const d = await (await request("/" + id)).json();
    expect(d.user.id).toBe(id);
    expect(d.user.role).toBe("user");
    for (const event of [
      "account.created",
      "email.changed",
      "account.edited",
      "account.deactivated",
      "account.reactivated",
      "credential.renewed",
    ])
      expect(d.history.some((h: { event: string }) => h.event === event)).toBe(
        true,
      );
    expect(JSON.stringify(d).includes(regenerated)).toBe(false);
  });
  it("gestión • permisos con contraseña personal y protección ante entradas no admitidas", async () => {
    // Participante con contraseña personal tras la recuperación de la fase 2.
    const person = await db.user.findFirstOrThrow({
      where: { role: "user", temporaryUntil: null, banned: false },
    });
    const res = await login(person.email, context().memberPassword);
    expect(res.status).toBe(200);
    const session = res.headers.getSetCookie()[0].split(";")[0];
    memberSession = session;
    for (const url of ["", "/stats", "/export", "/import/template", "/" + id]) {
      expect((await request(url, "GET", undefined, session)).status).toBe(403);
    }
    expect((await request("?size=501")).status).toBe(400);
    expect((await request("/" + id, "PATCH", { role: "admin" })).status).toBe(
      400,
    );
    expect(
      (
        await request(
          "/import/preview",
          "POST",
          "nombre,email,role\na,a@example.test,admin",
        )
      ).status,
    ).toBe(400);
    const cross = await fetch(context().base + "/api/admin/users", {
      method: "POST",
      headers: {
        cookie: context().cookie,
        origin: "https://otro.example",
        "content-type": "application/json",
      },
      body: "{}",
    });
    expect(cross.status).toBe(403);
  });
  it("gestión • plantilla, vista previa, confirmaciones concurrentes y resultados parciales", async () => {
    expect((await request("/import/template")).status).toBe(200);
    const text =
      "nombre;email\r\n;" +
      changed +
      "\r\n;alta@example.test\r\n;ALTA@example.test\r\n;incorrecto";
    const count = await db.user.count();
    const p = await (await request("/import/preview", "POST", text)).json();
    expect(p.rows.map((r: { error: string }) => r.error)).toEqual([
      "Correo ya registrado",
      "",
      "Duplicado en el archivo",
      "Datos inválidos",
    ]);
    expect(await db.user.count()).toBe(count);
    const batches = await Promise.all(
      [1, 2].map(async () =>
        (await request("/import/confirm?offset=0", "POST", text)).json(),
      ),
    );
    expect(batches.flatMap((b) => b.rows).filter((r) => !r.error)).toHaveLength(
      1,
    );
    expect(await db.user.count()).toBe(count + 1);
    expect(JSON.stringify(batches)).not.toContain("temporaryPassword");
  });
  it("gestión • 400 participantes: paginación estable, búsquedas, filtros, estadísticas y CSV", async () => {
    await db.user.createMany({
      data: Array.from({ length: 400 }, (_, i) => ({
        id: "fixture-" + i.toString().padStart(3, "0"),
        email: "serie" + i + "@example.test",
        name: "=Grupo prueba",
        banned: i < 100,
        temporaryUntil:
          i < 200 ? null : new Date(Date.now() + (i < 300 ? -1 : 1) * 3600000),
      })),
    });
    const params = "?q=Grupo%20prueba&sort=name&dir=asc";
    const first = await (await request(params)).json(),
      second = await (await request(params + "&page=2")).json();
    expect(first.count).toBe(400);
    expect(first.rows).toHaveLength(20);
    expect(second.rows[0].id).toBe("fixture-020");
    expect((await (await request("?q=serie399@")).json()).rows[0].email).toBe(
      "serie399@example.test",
    );
    expect(
      (
        await (
          await request(
            params + "&activation=pending&role=user&state=enabled&size=100",
          )
        ).json()
      ).rows,
    ).toHaveLength(100);
    const s = await (await request("/stats")).json();
    expect(s.total).toBe(await db.user.count({ where: { role: "user" } }));
    expect(s.personal + s.pending + s.expired + s.disabled).toBe(s.total);
    const csv = await (await request("/export" + params)).text();
    expect(csv.trimEnd().split("\r\n")).toHaveLength(401);
    expect(csv).toContain('"\'=Grupo prueba"');
    expect(csv).not.toMatch(/password|token|session|fixture-/i);
    expect(csv).not.toContain(changed);
    expect(
      await db.auditLog.count({ where: { event: "users.exported" } }),
    ).toBeGreaterThan(0);
    expect(first.rows.every((r: Member) => r.role === "user")).toBe(true);
  });

  it.runIf(process.env.HECHOS_VISUAL_TEST === "1")(
    "navegador • navegación, temas, accesibilidad y copia de contraseñas",
    async () => {
      const adminEmail = "administracion-navegador@example.test";
      const adminPassword = randomBytes(24).toString("base64url");
      await engine(db).api.createUser({
        body: { name: "Administración de navegador", email: adminEmail, password: adminPassword, role: "admin" },
      });
      const session = await login(adminEmail, adminPassword);
      expect(session.status).toBe(200);
      const browser = spawnSync(
        process.execPath,
        ["scripts/test-users-browser.mjs"],
        {
          input: JSON.stringify({
            memberCookie: memberSession,
            adminEmail,
            adminPassword,
            base: context().base,
            cookie: session.headers.getSetCookie().map(value => value.split(";")[0]).join("; "),
          }),
          stdio: ["pipe", "inherit", "inherit"],
          timeout: 240000,
        },
      );
      expect(browser.status).toBe(0);
      expect((await db.user.findUniqueOrThrow({ where: { email: adminEmail } })).theme).toBe("dark");
    },
    250000,
  );
}
