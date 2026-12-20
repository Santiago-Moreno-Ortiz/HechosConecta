-- CreateEnum
CREATE TYPE "AssessmentVersionStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "AssessmentAttemptStatus" AS ENUM ('IN_PROGRESS', 'PENDING_REVIEW', 'PASSED', 'FAILED');

-- CreateTable
CREATE TABLE "Questionnaire" (
    "id" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Questionnaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentVersion" (
    "id" UUID NOT NULL,
    "questionnaireId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "status" "AssessmentVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "title" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "passingPercent" INTEGER NOT NULL DEFAULT 80,
    "maxAttempts" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "AssessmentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentQuestion" (
    "id" UUID NOT NULL,
    "logicalId" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "required" BOOLEAN NOT NULL,

    CONSTRAINT "AssessmentQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentOption" (
    "id" UUID NOT NULL,
    "logicalId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,

    CONSTRAINT "AssessmentOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentAttempt" (
    "id" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "AssessmentAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMPTZ(3),
    "earnedPoints" INTEGER,
    "maximumPoints" INTEGER,
    "percent" DOUBLE PRECISION,

    CONSTRAINT "AssessmentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentAnswer" (
    "id" UUID NOT NULL,
    "attemptId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "optionIds" UUID[],
    "text" TEXT,
    "points" INTEGER,

    CONSTRAINT "AssessmentAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentReview" (
    "id" UUID NOT NULL,
    "answerId" UUID NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "feedback" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssessmentReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonProgress" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonId" UUID NOT NULL,
    "contentRef" TEXT NOT NULL,
    "positionMs" INTEGER NOT NULL DEFAULT 0,
    "durationMs" INTEGER,
    "intervals" JSONB NOT NULL,
    "completedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LessonProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Questionnaire_lessonId_key" ON "Questionnaire"("lessonId");

-- CreateIndex
CREATE INDEX "AssessmentVersion_questionnaireId_status_idx" ON "AssessmentVersion"("questionnaireId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentVersion_questionnaireId_number_key" ON "AssessmentVersion"("questionnaireId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentQuestion_versionId_logicalId_key" ON "AssessmentQuestion"("versionId", "logicalId");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentQuestion_versionId_position_key" ON "AssessmentQuestion"("versionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentOption_questionId_logicalId_key" ON "AssessmentOption"("questionId", "logicalId");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentOption_questionId_position_key" ON "AssessmentOption"("questionId", "position");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_userId_versionId_startedAt_idx" ON "AssessmentAttempt"("userId", "versionId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentAnswer_attemptId_questionId_key" ON "AssessmentAnswer"("attemptId", "questionId");

-- CreateIndex
CREATE INDEX "AssessmentReview_answerId_createdAt_idx" ON "AssessmentReview"("answerId", "createdAt");

-- CreateIndex
CREATE INDEX "LessonProgress_userId_updatedAt_idx" ON "LessonProgress"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "LessonProgress_userId_lessonId_contentRef_key" ON "LessonProgress"("userId", "lessonId", "contentRef");

-- AddForeignKey
ALTER TABLE "Questionnaire" ADD CONSTRAINT "Questionnaire_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentVersion" ADD CONSTRAINT "AssessmentVersion_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "Questionnaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentQuestion" ADD CONSTRAINT "AssessmentQuestion_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "AssessmentVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentOption" ADD CONSTRAINT "AssessmentOption_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "AssessmentQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "AssessmentVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAnswer" ADD CONSTRAINT "AssessmentAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "AssessmentAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAnswer" ADD CONSTRAINT "AssessmentAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "AssessmentQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentReview" ADD CONSTRAINT "AssessmentReview_answerId_fkey" FOREIGN KEY ("answerId") REFERENCES "AssessmentAnswer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentReview" ADD CONSTRAINT "AssessmentReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssessmentVersion" ADD CONSTRAINT "assessment_version_limits" CHECK (number > 0 AND "passingPercent" BETWEEN 0 AND 100 AND ("maxAttempts" IS NULL OR "maxAttempts" BETWEEN 1 AND 1000) AND (status <> 'PUBLISHED' OR "publishedAt" IS NOT NULL));
ALTER TABLE "AssessmentQuestion" ADD CONSTRAINT "assessment_question_limits" CHECK (position >= 0 AND points BETWEEN 1 AND 10000 AND type IN ('SINGLE', 'MULTIPLE', 'TRUE_FALSE', 'OPEN'));
ALTER TABLE "AssessmentOption" ADD CONSTRAINT "assessment_option_position" CHECK (position >= 0);
ALTER TABLE "AssessmentReview" ADD CONSTRAINT "assessment_review_points" CHECK (points >= 0);
ALTER TABLE "LessonProgress" ADD CONSTRAINT "lesson_progress_position" CHECK ("positionMs" >= 0 AND ("durationMs" IS NULL OR ("durationMs" > 0 AND "positionMs" <= "durationMs")));
CREATE UNIQUE INDEX "assessment_one_draft" ON "AssessmentVersion" ("questionnaireId") WHERE status = 'DRAFT';

CREATE FUNCTION protect_assessment_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'PUBLISHED' THEN RAISE EXCEPTION 'Published assessment versions are immutable'; END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER "assessment_version_immutable" BEFORE UPDATE OR DELETE ON "AssessmentVersion" FOR EACH ROW EXECUTE FUNCTION protect_assessment_version();

CREATE FUNCTION protect_assessment_question() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parent_id uuid;
BEGIN
  IF TG_OP <> 'INSERT' AND EXISTS (SELECT 1 FROM "AssessmentVersion" WHERE id = OLD."versionId" AND status = 'PUBLISHED') THEN RAISE EXCEPTION 'Published questions are immutable'; END IF;
  IF TG_OP <> 'DELETE' THEN
    parent_id := NEW."versionId";
    IF EXISTS (SELECT 1 FROM "AssessmentVersion" WHERE id = parent_id AND status = 'PUBLISHED') THEN RAISE EXCEPTION 'Published questions are immutable'; END IF;
    RETURN NEW;
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER "assessment_question_immutable" BEFORE INSERT OR UPDATE OR DELETE ON "AssessmentQuestion" FOR EACH ROW EXECUTE FUNCTION protect_assessment_question();

CREATE FUNCTION protect_assessment_option() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND EXISTS (SELECT 1 FROM "AssessmentQuestion" q JOIN "AssessmentVersion" v ON v.id = q."versionId" WHERE q.id = OLD."questionId" AND v.status = 'PUBLISHED') THEN RAISE EXCEPTION 'Published options are immutable'; END IF;
  IF TG_OP <> 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM "AssessmentQuestion" q JOIN "AssessmentVersion" v ON v.id = q."versionId" WHERE q.id = NEW."questionId" AND v.status = 'PUBLISHED') THEN RAISE EXCEPTION 'Published options are immutable'; END IF;
    RETURN NEW;
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER "assessment_option_immutable" BEFORE INSERT OR UPDATE OR DELETE ON "AssessmentOption" FOR EACH ROW EXECUTE FUNCTION protect_assessment_option();
