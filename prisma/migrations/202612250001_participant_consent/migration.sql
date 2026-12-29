CREATE TYPE "ConsentAction" AS ENUM ('GRANT', 'WITHDRAW');
CREATE TABLE "ConsentPurpose" (
  "id" TEXT PRIMARY KEY CHECK (length("id") BETWEEN 1 AND 80),
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "currentVersion" INTEGER NOT NULL CHECK ("currentVersion" > 0)
);
CREATE TABLE "ConsentNotice" (
  "id" UUID PRIMARY KEY,
  "purposeId" TEXT NOT NULL REFERENCES "ConsentPurpose"("id") ON DELETE RESTRICT,
  "version" INTEGER NOT NULL CHECK ("version" > 0),
  "title" TEXT NOT NULL CHECK (length(trim("title")) > 0),
  "description" TEXT NOT NULL CHECK (length(trim("description")) > 0),
  "consequences" TEXT NOT NULL CHECK (length(trim("consequences")) > 0),
  "approvedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("purposeId", "version"), UNIQUE ("id", "purposeId")
);
CREATE TABLE "ConsentEvent" (
  "id" UUID PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "purposeId" TEXT NOT NULL REFERENCES "ConsentPurpose"("id") ON DELETE RESTRICT,
  "noticeId" UUID NOT NULL,
  "relatedGrantId" UUID UNIQUE REFERENCES "ConsentEvent"("id") ON DELETE RESTRICT,
  "action" "ConsentAction" NOT NULL,
  "revision" INTEGER NOT NULL CHECK ("revision" > 0),
  "method" TEXT NOT NULL DEFAULT 'PARTICIPANT_WEB' CHECK ("method" = 'PARTICIPANT_WEB'),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("noticeId", "purposeId") REFERENCES "ConsentNotice"("id", "purposeId") ON DELETE RESTRICT,
  CHECK (("action" = 'GRANT' AND "relatedGrantId" IS NULL) OR ("action" = 'WITHDRAW' AND "relatedGrantId" IS NOT NULL)),
  UNIQUE ("userId", "purposeId", "revision")
);
CREATE INDEX "ConsentEvent_userId_purposeId_createdAt_idx" ON "ConsentEvent"("userId", "purposeId", "createdAt");
CREATE FUNCTION "consent_purpose_no_version_rollback"() RETURNS trigger AS $$
BEGIN
  IF NEW."id" <> OLD."id" OR NEW."currentVersion" < OLD."currentVersion" THEN
    RAISE EXCEPTION 'No se puede retroceder la versión de una finalidad';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER "consent_purpose_version_monotonic" BEFORE UPDATE ON "ConsentPurpose" FOR EACH ROW EXECUTE FUNCTION "consent_purpose_no_version_rollback"();
CREATE FUNCTION "consent_immutable"() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'La evidencia de consentimiento es inmutable'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER "consent_event_immutable" BEFORE UPDATE OR DELETE ON "ConsentEvent" FOR EACH ROW EXECUTE FUNCTION "consent_immutable"();
CREATE TRIGGER "consent_notice_immutable" BEFORE UPDATE OR DELETE ON "ConsentNotice" FOR EACH ROW EXECUTE FUNCTION "consent_immutable"();
CREATE FUNCTION "consent_event_server_time"() RETURNS trigger AS $$
BEGIN
  NEW."createdAt" := clock_timestamp();
  IF NEW."action" = 'WITHDRAW' AND NOT EXISTS (SELECT 1 FROM "ConsentEvent" e WHERE e."id" = NEW."relatedGrantId" AND e."userId" = NEW."userId" AND e."purposeId" = NEW."purposeId" AND e."action" = 'GRANT') THEN
    RAISE EXCEPTION 'La retirada debe referenciar un otorgamiento de la misma persona y finalidad';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER "consent_event_clock" BEFORE INSERT ON "ConsentEvent" FOR EACH ROW EXECUTE FUNCTION "consent_event_server_time"();
