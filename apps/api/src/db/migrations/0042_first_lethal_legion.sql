CREATE TYPE "public"."schooling_system" AS ENUM('EXTERNAL', 'HALF_BOARD', 'BOARDING');--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN "schooling_system" "schooling_system" DEFAULT 'EXTERNAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN "is_class_leader" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN "enrolled_on" date;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN "repeat_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "place_of_birth" varchar(255);--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "is_father_orphan" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "is_mother_orphan" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "is_needy" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "father_profession" varchar(255);--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "mother_profession" varchar(255);--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "tutor_name" varchar(255);--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "tutor_phone" varchar(50);--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "tutor_email" varchar(255);--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "has_chronic_disease" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "students" SET "is_father_orphan" = true WHERE "is_orphan" = true;
