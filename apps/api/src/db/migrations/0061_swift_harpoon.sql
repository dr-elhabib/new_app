CREATE TABLE "term_averages" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"term" varchar(10) NOT NULL,
	"student_id" integer NOT NULL,
	"class_id" integer NOT NULL,
	"value" numeric(5, 2) NOT NULL,
	"source" varchar(10) NOT NULL,
	"updated_by_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "term_averages_student_year_term_idx" UNIQUE("student_id","school_year_id","term")
);
--> statement-breakpoint
ALTER TABLE "term_averages" ADD CONSTRAINT "term_averages_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "term_averages" ADD CONSTRAINT "term_averages_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "term_averages" ADD CONSTRAINT "term_averages_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "term_averages" ADD CONSTRAINT "term_averages_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "term_averages" ADD CONSTRAINT "term_averages_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "term_averages_adviser_year_idx" ON "term_averages" USING btree ("adviser_id","school_year_id");