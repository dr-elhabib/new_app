CREATE TABLE "term_locks" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"term" varchar(10) NOT NULL,
	"locked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_by_user_id" integer,
	CONSTRAINT "term_locks_adviser_year_term_idx" UNIQUE("adviser_id","school_year_id","term")
);
--> statement-breakpoint
ALTER TABLE "term_locks" ADD CONSTRAINT "term_locks_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "term_locks" ADD CONSTRAINT "term_locks_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "term_locks" ADD CONSTRAINT "term_locks_locked_by_user_id_users_id_fk" FOREIGN KEY ("locked_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "term_locks_adviser_year_idx" ON "term_locks" USING btree ("adviser_id","school_year_id");