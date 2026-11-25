CREATE TABLE "analysis_completions" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"analysis_code" varchar(40) NOT NULL,
	"term" varchar(10),
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_completions_adviser_year_code_term_uq" UNIQUE NULLS NOT DISTINCT("adviser_id","school_year_id","analysis_code","term")
);
--> statement-breakpoint
ALTER TABLE "task_step_snapshots" ADD COLUMN "completion_mode" varchar(10) DEFAULT 'MANUAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "task_step_snapshots" ADD COLUMN "auto_source_ref" varchar(100);--> statement-breakpoint
ALTER TABLE "task_step_snapshots" ADD COLUMN "suggested_done" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "analysis_completions" ADD CONSTRAINT "analysis_completions_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_completions" ADD CONSTRAINT "analysis_completions_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;