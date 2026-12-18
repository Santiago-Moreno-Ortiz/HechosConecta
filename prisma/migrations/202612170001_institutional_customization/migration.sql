CREATE TABLE "InstitutionalAsset" (
  "id" UUID PRIMARY KEY,
  "slot" TEXT NOT NULL CHECK ("slot" IN ('logoId', 'faviconId', 'loginBackgroundId', 'welcomeImageId')),
  "contentType" TEXT NOT NULL CHECK ("contentType" IN ('image/webp', 'image/png')),
  "bytes" INTEGER NOT NULL CHECK ("bytes" BETWEEN 1 AND 10485760),
  "width" INTEGER NOT NULL CHECK ("width" > 0),
  "height" INTEGER NOT NULL CHECK ("height" > 0),
  "uploadedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "publishedAt" TIMESTAMPTZ(3)
);

ALTER TABLE "SiteSettings"
  ADD COLUMN "welcomeTitle" TEXT NOT NULL DEFAULT 'Formación y empleo',
  ADD COLUMN "welcomeText" TEXT,
  ADD COLUMN "trainingTitle" TEXT NOT NULL DEFAULT 'Formación',
  ADD COLUMN "trainingText" TEXT,
  ADD COLUMN "employmentTitle" TEXT NOT NULL DEFAULT 'Empleo',
  ADD COLUMN "employmentText" TEXT,
  ADD COLUMN "footerText" TEXT,
  ADD COLUMN "primaryColor" TEXT NOT NULL DEFAULT '#142d40',
  ADD COLUMN "secondaryColor" TEXT NOT NULL DEFAULT '#28637b',
  ADD COLUMN "accentColor" TEXT NOT NULL DEFAULT '#4387a1',
  ADD COLUMN "contactEmail" TEXT,
  ADD COLUMN "contactPhone" TEXT,
  ADD COLUMN "contactAddress" TEXT,
  ADD COLUMN "officialUrl" TEXT,
  ADD COLUMN "socialLinks" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "legalLinks" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "logoId" UUID REFERENCES "InstitutionalAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN "faviconId" UUID REFERENCES "InstitutionalAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN "loginBackgroundId" UUID REFERENCES "InstitutionalAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN "welcomeImageId" UUID REFERENCES "InstitutionalAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1 CHECK ("version" > 0),
  ADD COLUMN "updatedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "SiteSettings_colors_valid" CHECK (
    "primaryColor" ~ '^#[0-9a-f]{6}$' AND "secondaryColor" ~ '^#[0-9a-f]{6}$' AND "accentColor" ~ '^#[0-9a-f]{6}$'
  );

CREATE TABLE "InstitutionVersion" (
  "version" INTEGER PRIMARY KEY,
  "snapshot" JSONB NOT NULL,
  "changed" TEXT[] NOT NULL,
  "operation" TEXT NOT NULL CHECK ("operation" IN ('initial', 'publish', 'restore', 'defaults')),
  "restoredFrom" INTEGER,
  "actorId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "actorName" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "InstitutionVersion" ("version", "snapshot", "changed", "operation", "createdAt")
SELECT "version", to_jsonb(s) - ARRAY['id','version','language','timeZone','createdAt','updatedAt','updatedById'],
       ARRAY[]::TEXT[], 'initial', "updatedAt"
FROM "SiteSettings" s;
