-- Ensure the lookup rows exist so existing classes can be backfilled (same values as db/seeds/curriculum.ts).
INSERT INTO "levels" ("code", "name_ar", "school_type", "order_index") VALUES
  ('1AP', 'أولى ابتدائي', 'PRIMARY', 1),
  ('2AP', 'ثانية ابتدائي', 'PRIMARY', 2),
  ('3AP', 'ثالثة ابتدائي', 'PRIMARY', 3),
  ('4AP', 'رابعة ابتدائي', 'PRIMARY', 4),
  ('5AP', 'خامسة ابتدائي', 'PRIMARY', 5),
  ('1AM', 'أولى متوسط', 'MIDDLE', 6),
  ('2AM', 'ثانية متوسط', 'MIDDLE', 7),
  ('3AM', 'ثالثة متوسط', 'MIDDLE', 8),
  ('4AM', 'رابعة متوسط', 'MIDDLE', 9),
  ('1AS', 'أولى ثانوي', 'SECONDARY', 10),
  ('2AS', 'ثانية ثانوي', 'SECONDARY', 11),
  ('3AS', 'ثالثة ثانوي', 'SECONDARY', 12)
ON CONFLICT ("code") DO NOTHING;--> statement-breakpoint
INSERT INTO "streams" ("code", "name_ar") VALUES
  ('ST', 'جذع مشترك علوم وتكنولوجيا'),
  ('L', 'جذع مشترك آداب'),
  ('SE', 'علوم تجريبية'),
  ('M', 'رياضيات'),
  ('TM', 'تقني رياضي'),
  ('GE', 'تسيير واقتصاد'),
  ('LP', 'آداب وفلسفة'),
  ('LE', 'لغات أجنبية')
ON CONFLICT ("code") DO NOTHING;--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "level_id" integer;--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "specialty_id" integer;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_specialty_id_streams_id_fk" FOREIGN KEY ("specialty_id") REFERENCES "public"."streams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
UPDATE "classes" SET "level_id" = (SELECT "id" FROM "levels" WHERE "levels"."code" = "classes"."level");--> statement-breakpoint
UPDATE "classes" SET "specialty_id" = (SELECT "id" FROM "streams" WHERE "streams"."code" = "classes"."stream") WHERE "level_id" IN (SELECT "id" FROM "levels" WHERE "school_type" = 'SECONDARY');--> statement-breakpoint
ALTER TABLE "classes" ALTER COLUMN "level_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "classes" DROP COLUMN "level";--> statement-breakpoint
ALTER TABLE "classes" DROP COLUMN "stream";
