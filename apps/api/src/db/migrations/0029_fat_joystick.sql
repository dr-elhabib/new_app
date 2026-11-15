ALTER TABLE "public"."terms" ALTER COLUMN "term" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."term";--> statement-breakpoint
CREATE TYPE "public"."term" AS ENUM('T1', 'T2', 'T3');--> statement-breakpoint
ALTER TABLE "public"."terms" ALTER COLUMN "term" SET DATA TYPE "public"."term" USING "term"::"public"."term";