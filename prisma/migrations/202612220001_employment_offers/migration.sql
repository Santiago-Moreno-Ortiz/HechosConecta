CREATE TYPE "EmploymentMode" AS ENUM ('ONSITE', 'HYBRID', 'REMOTE');

CREATE TYPE "EmploymentSchedule" AS ENUM ('FULL_TIME', 'PART_TIME', 'OTHER');

CREATE TYPE "EmploymentOfferStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TABLE "EmploymentOffer" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "organization" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "mode" "EmploymentMode" NOT NULL,
    "schedule" "EmploymentSchedule" NOT NULL,
    "contractType" TEXT,
    "description" TEXT NOT NULL,
    "requirements" TEXT NOT NULL,
    "benefits" TEXT,
    "applicationUrl" TEXT NOT NULL,
    "deadline" DATE,
    "status" "EmploymentOfferStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "responsibleAdminId" TEXT NOT NULL,

    CONSTRAINT "EmploymentOffer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmploymentOffer_status_updatedAt_id_idx" ON "EmploymentOffer"("status", "updatedAt", "id");
CREATE INDEX "EmploymentOffer_status_publishedAt_id_idx" ON "EmploymentOffer"("status", "publishedAt", "id");
CREATE INDEX "EmploymentOffer_mode_schedule_status_idx" ON "EmploymentOffer"("mode", "schedule", "status");
CREATE INDEX "EmploymentOffer_deadline_idx" ON "EmploymentOffer"("deadline");
CREATE INDEX "EmploymentOffer_responsibleAdminId_createdAt_idx" ON "EmploymentOffer"("responsibleAdminId", "createdAt");

ALTER TABLE "EmploymentOffer"
    ADD CONSTRAINT "EmploymentOffer_responsibleAdminId_fkey"
    FOREIGN KEY ("responsibleAdminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
