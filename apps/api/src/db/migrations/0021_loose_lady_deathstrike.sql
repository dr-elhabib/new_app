CREATE TABLE "follow_ups" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"opened_on" date NOT NULL,
	"closed_on" date,
	"close_summary" text,
	"status" varchar(12) DEFAULT 'OPEN' NOT NULL,
	"last_activity_on" date NOT NULL,
	"inactivity_notified_on" date,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "follow_ups_adviser_year_idx" ON "follow_ups" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE INDEX "follow_ups_student_idx" ON "follow_ups" USING btree ("student_id");--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_follow_up_id_follow_ups_id_fk" FOREIGN KEY ("follow_up_id") REFERENCES "public"."follow_ups"("id") ON DELETE set null ON UPDATE no action;