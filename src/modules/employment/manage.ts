import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { AccessError } from "@/modules/auth/policy";
import { dateValue, employmentOfferFilters, employmentOfferInput } from "./contracts";

const include = { responsibleAdmin: { select: { id: true, name: true } } } as const;
type OfferInput = ReturnType<typeof employmentOfferInput.parse>;
type Filters = z.infer<typeof employmentOfferFilters>;
type Action = "publish" | "withdraw" | "archive";

function payload(input: OfferInput) {
  return {
    ...input,
    deadline: dateValue(input.deadline),
  };
}

async function record(tx: Prisma.TransactionClient, actorId: string, event: string, offerId: string, from?: string, to?: string) {
  await tx.auditLog.create({ data: {
    actorId,
    event: `employment.offer-${event}`,
    result: "ok",
    metadata: { offerId, ...(from ? { from } : {}), ...(to ? { to } : {}) },
  } });
}

export async function listOffers(headers: Headers, params: URLSearchParams) {
  const filters: Filters = employmentOfferFilters.parse(Object.fromEntries(params));
  return database().$transaction(async tx => {
    await requireAdmin(headers, tx);
    const where: Prisma.EmploymentOfferWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.mode ? { mode: filters.mode } : {}),
      ...(filters.schedule ? { schedule: filters.schedule } : {}),
      ...(filters.q ? { OR: [
        { title: { contains: filters.q, mode: "insensitive" } },
        { organization: { contains: filters.q, mode: "insensitive" } },
        { location: { contains: filters.q, mode: "insensitive" } },
      ] } : {}),
    };
    const sortField: Prisma.EmploymentOfferOrderByWithRelationInput = filters.sort === "title"
      ? { title: filters.dir }
      : filters.sort === "createdAt"
        ? { createdAt: filters.dir }
        : filters.sort === "publishedAt"
          ? { publishedAt: filters.dir }
          : filters.sort === "deadline"
            ? { deadline: filters.dir }
            : { updatedAt: filters.dir };
    const orderBy: Prisma.EmploymentOfferOrderByWithRelationInput[] = [sortField, { id: "asc" }];
    const total = await tx.employmentOffer.count({ where });
    const rows = await tx.employmentOffer.findMany({ where, include, orderBy, skip: (filters.page - 1) * filters.size, take: filters.size });
    return { rows, total, page: filters.page, size: filters.size, pages: Math.ceil(total / filters.size) };
  }, { isolationLevel: "RepeatableRead" });
}

export async function offerDetail(headers: Headers, id: string) {
  return database().$transaction(async tx => {
    await requireAdmin(headers, tx);
    const offer = await tx.employmentOffer.findUnique({ where: { id }, include });
    if (!offer) throw new AccessError(404, "La oferta no está disponible.");
    return offer;
  });
}

export async function saveOffer(headers: Headers, input: OfferInput, id?: string) {
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    if (id) {
      await tx.$queryRaw`SELECT "id" FROM "EmploymentOffer" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const current = await tx.employmentOffer.findUnique({ where: { id } });
      if (!current) throw new AccessError(404, "La oferta no está disponible.");
      if (current.status === "ARCHIVED") throw new AccessError(409, "No se pueden editar ofertas archivadas.");
      const updated = await tx.employmentOffer.update({ where: { id }, data: payload(input), include });
      await record(tx, actor.id, "updated", id, current.status, updated.status);
      return updated;
    }
    const created = await tx.employmentOffer.create({
      data: { id: randomUUID(), ...payload(input), responsibleAdminId: actor.id },
      include,
    });
    await record(tx, actor.id, "created", created.id, undefined, created.status);
    return created;
  }, { timeout: 12000 });
}

function canPublish(offer: {
  title: string; organization: string; location: string; mode: string; schedule: string;
  contractType: string | null; description: string; requirements: string; benefits: string | null;
  applicationUrl: string; deadline: Date | null;
}) {
  return employmentOfferInput.safeParse({
    title: offer.title,
    organization: offer.organization,
    location: offer.location,
    mode: offer.mode,
    schedule: offer.schedule,
    contractType: offer.contractType,
    description: offer.description,
    requirements: offer.requirements,
    benefits: offer.benefits,
    applicationUrl: offer.applicationUrl,
    deadline: offer.deadline?.toISOString().slice(0, 10) ?? null,
  }).success;
}

export async function changeOfferStatus(headers: Headers, id: string, action: Action) {
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    await tx.$queryRaw`SELECT "id" FROM "EmploymentOffer" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const current = await tx.employmentOffer.findUnique({ where: { id } });
    if (!current) throw new AccessError(404, "La oferta no está disponible.");
    if (action === "publish") {
      if (current.status !== "DRAFT") throw new AccessError(409, "Solo se pueden publicar borradores.");
      if (!canPublish(current)) throw new AccessError(422, "Revisa la información obligatoria antes de publicar.");
    } else if (action === "withdraw") {
      if (current.status !== "PUBLISHED") throw new AccessError(409, "Solo se pueden retirar ofertas publicadas.");
    } else if (current.status === "ARCHIVED") {
      throw new AccessError(409, "La oferta ya está archivada.");
    }
    const now = new Date();
    const data = action === "publish"
      ? { status: "PUBLISHED" as const, publishedAt: now, archivedAt: null }
      : action === "withdraw"
        ? { status: "DRAFT" as const, publishedAt: null }
        : { status: "ARCHIVED" as const, archivedAt: now };
    const offer = await tx.employmentOffer.update({ where: { id }, data, include });
    const event = action === "withdraw" ? "withdrawn" : action === "publish" ? "published" : "archived";
    await record(tx, actor.id, event, id, current.status, offer.status);
    return offer;
  }, { timeout: 12000 });
}
