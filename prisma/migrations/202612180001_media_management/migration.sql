CREATE TYPE "MediaKind" AS ENUM ('VIDEO', 'IMAGE', 'PDF', 'SUBTITLE');
CREATE TYPE "MediaOrigin" AS ENUM ('LOCAL', 'EXTERNAL');
CREATE TYPE "MediaProvider" AS ENUM ('YOUTUBE', 'VIMEO');
CREATE TYPE "MediaStatus" AS ENUM ('UPLOADING', 'PROCESSING', 'READY', 'FAILED', 'ARCHIVED');

CREATE TABLE "MediaResource" (
  "id" UUID PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "kind" "MediaKind" NOT NULL,
  "origin" "MediaOrigin" NOT NULL,
  "provider" "MediaProvider",
  "externalId" TEXT,
  "mime" TEXT,
  "bytes" INTEGER CHECK ("bytes" > 0),
  "previewBytes" INTEGER CHECK ("previewBytes" > 0),
  "durationMs" INTEGER CHECK ("durationMs" > 0),
  "width" INTEGER CHECK ("width" > 0),
  "height" INTEGER CHECK ("height" > 0),
  "pages" INTEGER CHECK ("pages" > 0),
  "status" "MediaStatus" NOT NULL,
  "coverId" UUID REFERENCES "MediaResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "actorId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "reservedBytes" INTEGER CHECK ("reservedBytes" > 0),
  "leaseUntil" TIMESTAMPTZ(3),
  "failure" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "archivedAt" TIMESTAMPTZ(3),
  CONSTRAINT "MediaResource_origin_fields" CHECK (
    ("origin" = 'LOCAL' AND "provider" IS NULL AND "externalId" IS NULL) OR
    ("origin" = 'EXTERNAL' AND "kind" = 'VIDEO' AND "provider" IS NOT NULL AND "externalId" IS NOT NULL AND "bytes" IS NULL AND "mime" IS NULL AND "status" IN ('READY','ARCHIVED'))
  ),
  CONSTRAINT "MediaResource_ready_file" CHECK (
    "origin" = 'EXTERNAL' OR "status" NOT IN ('READY','ARCHIVED') OR
    ("mime" IS NOT NULL AND "bytes" IS NOT NULL AND
      (("kind" = 'VIDEO' AND "mime" = 'video/mp4' AND "durationMs" IS NOT NULL AND "width" IS NOT NULL AND "height" IS NOT NULL) OR
       ("kind" = 'IMAGE' AND "mime" = 'image/webp' AND "width" IS NOT NULL AND "height" IS NOT NULL) OR
       ("kind" = 'PDF' AND "mime" = 'application/pdf' AND "previewBytes" IS NOT NULL AND "pages" IS NOT NULL) OR
       ("kind" = 'SUBTITLE' AND "mime" = 'text/vtt')))
  ),
  CONSTRAINT "MediaResource_archive_fields" CHECK (("status" = 'ARCHIVED') = ("archivedAt" IS NOT NULL))
);

CREATE TABLE "MediaTrack" (
  "videoId" UUID NOT NULL REFERENCES "MediaResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "resourceId" UUID NOT NULL REFERENCES "MediaResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "language" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY ("videoId", "language"),
  CHECK ("videoId" <> "resourceId")
);

CREATE UNIQUE INDEX "MediaTrack_one_default" ON "MediaTrack"("videoId") WHERE "isDefault";
CREATE INDEX "MediaTrack_resourceId_idx" ON "MediaTrack"("resourceId");
CREATE INDEX "MediaResource_status_leaseUntil_idx" ON "MediaResource"("status", "leaseUntil");
CREATE INDEX "MediaResource_kind_origin_status_idx" ON "MediaResource"("kind", "origin", "status");
CREATE INDEX "MediaResource_createdAt_id_idx" ON "MediaResource"("createdAt", "id");
CREATE INDEX "MediaResource_title_id_idx" ON "MediaResource"("title", "id");
CREATE INDEX "MediaResource_bytes_id_idx" ON "MediaResource"("bytes", "id");
CREATE INDEX "MediaResource_coverId_idx" ON "MediaResource"("coverId");
