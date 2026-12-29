CREATE TYPE "LegalAuthorityPermission" AS ENUM ('PREPARE', 'REQUEST_REVIEW', 'REVIEW', 'APPROVE', 'AUTHORIZE_PUBLICATION', 'PUBLISH', 'MANAGE_AUTHORIZATIONS');
CREATE TYPE "LegalWorkflowKind" AS ENUM ('REVIEW', 'APPROVE', 'AUTHORIZE_PUBLICATION', 'PUBLISH', 'WITHDRAW');
CREATE TABLE "LegalMandate" (
  "id" UUID PRIMARY KEY,
  "subjectId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "verifierId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "entity" TEXT NOT NULL CHECK ("entity" = 'ASOCIACIÓN HECHOS'),
  "evidenceReference" TEXT NOT NULL CHECK (length(trim("evidenceReference")) BETWEEN 8 AND 1000),
  "designatedAt" TIMESTAMPTZ(3) NOT NULL,
  "verifiedAt" TIMESTAMPTZ(3) NOT NULL,
  "validUntil" TIMESTAMPTZ(3),
  "revokedAt" TIMESTAMPTZ(3),
  "revokedById" TEXT REFERENCES "User"("id") ON DELETE RESTRICT,
  "sealedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("subjectId" <> "verifierId"),
  CHECK ("designatedAt" <= "verifiedAt" AND "verifiedAt" <= "createdAt"),
  CHECK ("validUntil" IS NULL OR "validUntil" > "verifiedAt"),
  CHECK (("revokedAt" IS NULL) = ("revokedById" IS NULL)),
  CHECK ("revokedAt" IS NULL OR "revokedAt" >= "createdAt")
);
CREATE INDEX "LegalMandate_subjectId_revokedAt_validUntil_idx" ON "LegalMandate" ("subjectId", "revokedAt", "validUntil");
CREATE TABLE "LegalMandatePermission" (
  "mandateId" UUID NOT NULL REFERENCES "LegalMandate"("id") ON DELETE RESTRICT,
  "permission" "LegalAuthorityPermission" NOT NULL,
  PRIMARY KEY ("mandateId", "permission")
);
CREATE TABLE "LegalWorkflowEvent" (
  "id" UUID PRIMARY KEY,
  "versionId" UUID NOT NULL REFERENCES "LegalVersion"("id") ON DELETE RESTRICT,
  "kind" "LegalWorkflowKind" NOT NULL,
  "actorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "mandateId" UUID NOT NULL REFERENCES "LegalMandate"("id") ON DELETE RESTRICT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("versionId", "kind")
);
CREATE INDEX "LegalWorkflowEvent_versionId_createdAt_idx" ON "LegalWorkflowEvent" ("versionId", "createdAt");
CREATE FUNCTION "legal_append_only"() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'El registro jurídico es inmutable'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER "legal_permission_immutable" BEFORE UPDATE OR DELETE ON "LegalMandatePermission" FOR EACH ROW EXECUTE FUNCTION "legal_append_only"();
CREATE FUNCTION "legal_permission_sealed"() RETURNS trigger AS $$
DECLARE sealed TIMESTAMPTZ;
BEGIN
  SELECT "sealedAt" INTO sealed FROM "LegalMandate" WHERE id=NEW."mandateId" FOR UPDATE;
  IF NOT FOUND OR sealed IS NOT NULL THEN RAISE EXCEPTION 'Facultades ya selladas o designación inexistente'; END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER "legal_permission_no_late_insert" BEFORE INSERT ON "LegalMandatePermission" FOR EACH ROW EXECUTE FUNCTION "legal_permission_sealed"();
CREATE TRIGGER "legal_event_immutable" BEFORE UPDATE OR DELETE ON "LegalWorkflowEvent" FOR EACH ROW EXECUTE FUNCTION "legal_append_only"();
CREATE FUNCTION "legal_mandate_immutable"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'No se borran designaciones'; END IF;
  IF (NEW."id",NEW."subjectId",NEW."verifierId",NEW."entity",NEW."evidenceReference",NEW."designatedAt",NEW."verifiedAt",NEW."validUntil",NEW."createdAt") IS DISTINCT FROM
     (OLD."id",OLD."subjectId",OLD."verifierId",OLD."entity",OLD."evidenceReference",OLD."designatedAt",OLD."verifiedAt",OLD."validUntil",OLD."createdAt") THEN
    RAISE EXCEPTION 'El contenido de la designación es inmutable';
  END IF;
  IF NOT ((OLD."sealedAt" IS NULL AND NEW."sealedAt" IS NOT NULL AND OLD."revokedAt" IS NULL AND NEW."revokedAt" IS NULL AND NEW."revokedById" IS NULL)
    OR (OLD."sealedAt" IS NOT NULL AND NEW."sealedAt" = OLD."sealedAt" AND OLD."revokedAt" IS NULL AND NEW."revokedAt" IS NOT NULL AND NEW."revokedById" IS NOT NULL)) THEN
    RAISE EXCEPTION 'Solo se admite el sellado inicial o la revocación';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER "legal_mandate_no_mutation" BEFORE UPDATE OR DELETE ON "LegalMandate" FOR EACH ROW EXECUTE FUNCTION "legal_mandate_immutable"();
CREATE OR REPLACE FUNCTION "protect_legal_version"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'No se pueden borrar versiones legales'; END IF;
  IF (NEW."id",NEW."documentId",NEW."number",NEW."title",NEW."content",NEW."sources",NEW."legalNotes",NEW."authorId",NEW."createdAt") IS DISTINCT FROM
     (OLD."id",OLD."documentId",OLD."number",OLD."title",OLD."content",OLD."sources",OLD."legalNotes",OLD."authorId",OLD."createdAt") THEN
    RAISE EXCEPTION 'El contenido de una versión es inmutable';
  END IF;
  IF OLD."status" IN ('PUBLISHED','ARCHIVED') THEN RAISE EXCEPTION 'La versión ya está cerrada'; END IF;
  IF OLD."status" = 'APPROVED' AND NOT (NEW."status" = 'PUBLISHED' AND NEW."publishedAt" IS NOT NULL AND
    (NEW."reviewerId",NEW."reviewedAt",NEW."approverId",NEW."approvedAt") IS NOT DISTINCT FROM (OLD."reviewerId",OLD."reviewedAt",OLD."approverId",OLD."approvedAt") AND
    EXISTS (SELECT 1 FROM "LegalWorkflowEvent" WHERE "versionId" = OLD."id" AND "kind" = 'PUBLISH')) THEN
    RAISE EXCEPTION 'La versión aprobada solo puede publicarse mediante el flujo';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE FUNCTION "validate_legal_workflow_event"() RETURNS trigger AS $$
DECLARE required "LegalAuthorityPermission";
BEGIN
  NEW."createdAt" := clock_timestamp();
  required := CASE NEW."kind" WHEN 'REVIEW' THEN 'REVIEW'::"LegalAuthorityPermission" WHEN 'APPROVE' THEN 'APPROVE'::"LegalAuthorityPermission" WHEN 'AUTHORIZE_PUBLICATION' THEN 'AUTHORIZE_PUBLICATION'::"LegalAuthorityPermission" ELSE 'PUBLISH'::"LegalAuthorityPermission" END;
  IF NOT EXISTS (SELECT 1 FROM "LegalMandate" m JOIN "LegalMandatePermission" p ON p."mandateId"=m."id" JOIN "User" u ON u."id"=m."subjectId"
    WHERE m."id"=NEW."mandateId" AND m."subjectId"=NEW."actorId" AND p."permission"=required AND m."revokedAt" IS NULL
      AND m."sealedAt" IS NOT NULL AND m."verifiedAt" <= clock_timestamp() AND (m."validUntil" IS NULL OR m."validUntil" > clock_timestamp())
      AND NOT u."banned" AND u."temporaryUntil" IS NULL AND u."role"='admin') THEN
    RAISE EXCEPTION 'No existe facultad institucional activa';
  END IF;
  IF NEW."kind"='APPROVE' AND NOT EXISTS (SELECT 1 FROM "LegalWorkflowEvent" WHERE "versionId"=NEW."versionId" AND "kind"='REVIEW') THEN RAISE EXCEPTION 'Falta revisión'; END IF;
  IF NEW."kind"='AUTHORIZE_PUBLICATION' AND NOT EXISTS (SELECT 1 FROM "LegalWorkflowEvent" WHERE "versionId"=NEW."versionId" AND "kind"='APPROVE') THEN RAISE EXCEPTION 'Falta aprobación'; END IF;
  IF NEW."kind"='PUBLISH' AND NOT EXISTS (SELECT 1 FROM "LegalWorkflowEvent" WHERE "versionId"=NEW."versionId" AND "kind"='AUTHORIZE_PUBLICATION') THEN RAISE EXCEPTION 'Falta autorización de publicación'; END IF;
  IF NEW."kind"='WITHDRAW' AND NOT EXISTS (SELECT 1 FROM "LegalWorkflowEvent" WHERE "versionId"=NEW."versionId" AND "kind"='PUBLISH') THEN RAISE EXCEPTION 'Falta publicación'; END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER "legal_event_validate" BEFORE INSERT ON "LegalWorkflowEvent" FOR EACH ROW EXECUTE FUNCTION "validate_legal_workflow_event"();
