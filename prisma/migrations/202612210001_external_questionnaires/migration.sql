-- Additive MVP fields; no existing learning or assessment data is changed.
ALTER TABLE "Lesson" ADD COLUMN "externalQuestionnaireUrl" TEXT,
                     ADD COLUMN "externalQuestionnaireLabel" TEXT;
ALTER TABLE "Lesson" ADD CONSTRAINT "lesson_external_questionnaire_limits" CHECK (
  ("externalQuestionnaireUrl" IS NULL OR (length("externalQuestionnaireUrl") BETWEEN 9 AND 2048 AND "externalQuestionnaireUrl" ~* '^https://'))
  AND ("externalQuestionnaireLabel" IS NULL OR length("externalQuestionnaireLabel") BETWEEN 1 AND 80)
);
-- Defaults only: preserve all published settings and version snapshots.
ALTER TABLE "SiteSettings" ALTER COLUMN "primaryColor" SET DEFAULT '#1b7895',
                           ALTER COLUMN "secondaryColor" SET DEFAULT '#007fad',
                           ALTER COLUMN "accentColor" SET DEFAULT '#ffa630';
