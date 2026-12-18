import { database } from "../../lib/database";
import { requireAdmin } from "../auth/access";
import { AccessError } from "../auth/policy";
import { snapshotOf } from "./brand";
import { assetFields, defaultInstitution, institutionFields, institutionSchema, type Institution } from "./institution";
import { institutionalStorage } from "./storage";

export async function editorState() {
  const row = await database().siteSettings.findUniqueOrThrow({ where: { id: 1 } });
  return { settings: snapshotOf(row), version: row.version, updatedAt: row.updatedAt.toISOString() };
}

export async function institutionHistory(before?: number) {
  const entries = await database().institutionVersion.findMany({
    where: before ? { version: { lt: before } } : undefined,
    orderBy: { version: "desc" },
    take: 21,
    select: { version: true, changed: true, operation: true, restoredFrom: true, actorName: true, createdAt: true },
  });
  return { entries: entries.slice(0, 20), next: entries.length > 20 ? entries[19].version : null };
}

type Publication =
  | { version: number; operation: "publish"; data: Institution }
  | { version: number; operation: "restore"; target: number }
  | { version: number; operation: "defaults" };

export async function publishInstitution(headers: Headers, input: Publication) {
  const storage = institutionalStorage();
  return database().$transaction(async db => {
    const actor = await requireAdmin(headers, db, true);
    const current = await db.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
    const conflict = () => new AccessError(409, "Otra sesión ha publicado cambios. Carga la última versión antes de volver a publicar.");
    if (current.version !== input.version) throw conflict();

    let data = input.operation === "publish" ? input.data : defaultInstitution;
    if (input.operation === "restore") {
      const revision = await db.institutionVersion.findUnique({ where: { version: input.target } });
      if (!revision) throw new AccessError(404, "No se encontró esa versión.");
      data = institutionSchema.parse(revision.snapshot);
    }

    const assetRefs = assetFields.flatMap(slot => data[slot] ? [{ id: data[slot], slot }] : []);
    const assets = await db.institutionalAsset.findMany({ where: { id: { in: assetRefs.map(ref => ref.id) } } });
    for (const { slot, id } of assetRefs) {
      const asset = assets.find(item => item.id === id);
      if (!asset || asset.slot !== slot || (!asset.publishedAt && asset.uploadedById !== actor.id)
          || await storage.size(id).catch(() => 0) !== asset.bytes) {
        throw new AccessError(422, "Una imagen seleccionada no está disponible. Sustitúyela y vuelve a publicar.");
      }
    }

    const previous = snapshotOf(current);
    const changed = institutionFields.filter(key => JSON.stringify(data[key]) !== JSON.stringify(previous[key]));
    const version = input.version + 1;
    const updated = await db.siteSettings.updateMany({
      where: { id: 1, version: input.version },
      data: { ...data, version, updatedById: actor.id },
    });
    if (updated.count !== 1) throw conflict();

    if (assetRefs.length) {
      await db.institutionalAsset.updateMany({
        where: { id: { in: assetRefs.map(ref => ref.id) }, publishedAt: null },
        data: { publishedAt: new Date() },
      });
    }
    const restoredFrom = input.operation === "restore" ? input.target : undefined;
    await db.institutionVersion.create({ data: {
      version, snapshot: data, changed, operation: input.operation,
      restoredFrom, actorId: actor.id, actorName: actor.name,
    } });
    await db.auditLog.create({
      data: { event: "institution." + input.operation, actorId: actor.id, result: "ok",
        metadata: { version, changed, restoredFrom: restoredFrom ?? null } },
    });
    const replaced = assetFields.filter(field => data[field] !== previous[field]);
    if (replaced.length) await db.auditLog.create({
      data: { event: "institution.assets-changed", actorId: actor.id, result: "ok", metadata: { version, replaced } },
    });
    const row = await db.siteSettings.findUniqueOrThrow({ where: { id: 1 }, select: { updatedAt: true } });
    return { settings: data, version, updatedAt: row.updatedAt.toISOString() };
  });
}
