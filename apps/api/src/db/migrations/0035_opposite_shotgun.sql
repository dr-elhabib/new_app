ALTER TABLE "follow_ups" ALTER COLUMN "student_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD COLUMN "number" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD COLUMN "kind" varchar(20) DEFAULT 'INDIVIDUAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD COLUMN "group_id" integer;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD COLUMN "diagnosis_id" integer;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD COLUMN "program_item_id" integer;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD COLUMN "resource_url" text;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_group_id_guidance_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."guidance_groups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_program_item_id_program_items_id_fk" FOREIGN KEY ("program_item_id") REFERENCES "public"."program_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "follow_ups_group_idx" ON "follow_ups" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "follow_ups_diagnosis_idx" ON "follow_ups" USING btree ("diagnosis_id");