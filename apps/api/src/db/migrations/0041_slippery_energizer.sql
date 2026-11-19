CREATE TABLE "past_schooling_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"computed_at" timestamp with time zone NOT NULL,
	"payload" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "past_schooling_snapshots" ADD CONSTRAINT "past_schooling_snapshots_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "past_schooling_snapshots" ADD CONSTRAINT "past_schooling_snapshots_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "past_schooling_snapshots_adviser_year_uq" ON "past_schooling_snapshots" USING btree ("adviser_id","school_year_id");