ALTER TABLE "classes" ADD COLUMN "specialty_id" integer;--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "pending_specialty_id" integer;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_specialty_id_specialties_id_fk" FOREIGN KEY ("specialty_id") REFERENCES "public"."specialties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_pending_specialty_id_specialties_id_fk" FOREIGN KEY ("pending_specialty_id") REFERENCES "public"."specialties"("id") ON DELETE no action ON UPDATE no action;