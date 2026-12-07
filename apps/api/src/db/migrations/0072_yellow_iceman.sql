CREATE TABLE "progressive_orientation_drafts" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"station" varchar(10) NOT NULL,
	"status" varchar(10) DEFAULT 'DRAFT' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"inputs_version" timestamp with time zone NOT NULL,
	"generated_at" timestamp with time zone NOT NULL,
	"finalized_at" timestamp with time zone,
	"inputs" jsonb NOT NULL,
	"result" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "progressive_orientation_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"station" varchar(10) NOT NULL,
	"draft_id" integer NOT NULL,
	"version" integer NOT NULL,
	"generated_at" timestamp with time zone NOT NULL,
	"finalized_at" timestamp with time zone NOT NULL,
	"inputs" jsonb NOT NULL,
	"result" jsonb NOT NULL,
	"notes" jsonb NOT NULL,
	"handled" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "progressive_orientation_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"draft_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"note_ar" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orientation_draft_history" ADD COLUMN "generated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "orientation_draft_history" SET "generated_at" = "finalized_at";--> statement-breakpoint
ALTER TABLE "progressive_orientation_drafts" ADD CONSTRAINT "progressive_orientation_drafts_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progressive_orientation_drafts" ADD CONSTRAINT "progressive_orientation_drafts_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progressive_orientation_history" ADD CONSTRAINT "progressive_orientation_history_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progressive_orientation_history" ADD CONSTRAINT "progressive_orientation_history_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progressive_orientation_history" ADD CONSTRAINT "progressive_orientation_history_draft_id_progressive_orientation_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."progressive_orientation_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progressive_orientation_notes" ADD CONSTRAINT "progressive_orientation_notes_draft_id_progressive_orientation_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."progressive_orientation_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progressive_orientation_notes" ADD CONSTRAINT "progressive_orientation_notes_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "progressive_orientation_drafts_adviser_year_station_uq" ON "progressive_orientation_drafts" USING btree ("adviser_id","school_year_id","station");--> statement-breakpoint
CREATE INDEX "progressive_orientation_history_lookup_idx" ON "progressive_orientation_history" USING btree ("adviser_id","school_year_id","station","finalized_at");--> statement-breakpoint
CREATE UNIQUE INDEX "progressive_orientation_notes_draft_student_uq" ON "progressive_orientation_notes" USING btree ("draft_id","student_id");