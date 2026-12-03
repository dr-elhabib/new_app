CREATE TABLE "term_analysis_snapshot_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"term" varchar(10) NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"grades_version" timestamp with time zone,
	"payload" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "term_analysis_snapshot_history" ADD CONSTRAINT "term_analysis_snapshot_history_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "term_analysis_snapshot_history" ADD CONSTRAINT "term_analysis_snapshot_history_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "term_analysis_snapshot_history_lookup_idx" ON "term_analysis_snapshot_history" USING btree ("adviser_id","school_year_id","term","saved_at");