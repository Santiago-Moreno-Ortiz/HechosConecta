CREATE TYPE "LegalDocumentType" AS ENUM ('NOTICE', 'PRIVACY', 'COOKIES', 'TERMS', 'INTELLECTUAL_PROPERTY', 'ACCESSIBILITY');
CREATE TYPE "LegalVersionStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED');
CREATE TABLE "LegalDocument" (
  "id" UUID PRIMARY KEY, "type" "LegalDocumentType" NOT NULL UNIQUE,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE TABLE "LegalVersion" (
  "id" UUID PRIMARY KEY, "documentId" UUID NOT NULL REFERENCES "LegalDocument"("id") ON DELETE RESTRICT,
  "number" INTEGER NOT NULL CHECK ("number" > 0), "title" TEXT NOT NULL, "content" TEXT NOT NULL,
  "sources" TEXT NOT NULL, "legalNotes" TEXT NOT NULL, "status" "LegalVersionStatus" NOT NULL DEFAULT 'DRAFT',
  "authorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "reviewerId" TEXT REFERENCES "User"("id") ON DELETE RESTRICT, "reviewedAt" TIMESTAMPTZ(3),
  "approverId" TEXT REFERENCES "User"("id") ON DELETE RESTRICT, "approvedAt" TIMESTAMPTZ(3),
  "publishedAt" TIMESTAMPTZ(3), "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL, UNIQUE ("documentId", "number")
);
CREATE INDEX "LegalVersion_status_idx" ON "LegalVersion"("status");
CREATE TABLE "LegalDecision" ("id" TEXT PRIMARY KEY, "description" TEXT NOT NULL, "resolved" BOOLEAN NOT NULL DEFAULT false, "updatedAt" TIMESTAMPTZ(3) NOT NULL);
INSERT INTO "LegalDecision" ("id", "description", "updatedAt") VALUES
('representation', 'Confirmar representación, responsable y vigencia de identidad institucional.', CURRENT_TIMESTAMP),
('privacy-contact', 'Designar contacto específico de privacidad y valorar DPD.', CURRENT_TIMESTAMP),
('legal-bases', 'Determinar bases jurídicas, categorías y plazos de conservación.', CURRENT_TIMESTAMP),
('providers', 'Seleccionar proveedor y evaluar encargos y transferencias antes de datos reales.', CURRENT_TIMESTAMP),
('cookies', 'Verificar tecnologías externas, consentimiento cuando proceda y alternativas.', CURRENT_TIMESTAMP),
('approval', 'Definir quién puede acreditar aprobación y publicación institucional.', CURRENT_TIMESTAMP);
-- El texto es una instantánea: editar siempre crea una versión nueva.
CREATE FUNCTION "protect_legal_version"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'No se pueden borrar versiones legales'; END IF;
  IF (NEW."id", NEW."documentId", NEW."number", NEW."title", NEW."content", NEW."sources", NEW."legalNotes", NEW."authorId", NEW."createdAt") IS DISTINCT FROM
     (OLD."id", OLD."documentId", OLD."number", OLD."title", OLD."content", OLD."sources", OLD."legalNotes", OLD."authorId", OLD."createdAt") THEN
    RAISE EXCEPTION 'El contenido de una versión es inmutable';
  END IF;
  IF OLD."status" IN ('APPROVED', 'PUBLISHED', 'ARCHIVED') THEN RAISE EXCEPTION 'La versión ya está cerrada'; END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER "legal_version_immutable" BEFORE UPDATE OR DELETE ON "LegalVersion" FOR EACH ROW EXECUTE FUNCTION "protect_legal_version"();
