ALTER TABLE "User" ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'system',
ADD CONSTRAINT "User_theme_valid" CHECK ("theme" IN ('light','dark','system'));
