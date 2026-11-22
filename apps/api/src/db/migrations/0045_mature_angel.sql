ALTER TABLE "support_counselors" ADD COLUMN "adviser_id" integer;--> statement-breakpoint
ALTER TABLE "support_counselors" ADD COLUMN "is_published" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "support_students" ADD COLUMN "adviser_id" integer;--> statement-breakpoint
ALTER TABLE "support_students" ADD COLUMN "is_published" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "support_counselors" ADD CONSTRAINT "support_counselors_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_students" ADD CONSTRAINT "support_students_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;