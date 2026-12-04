CREATE TABLE "desires" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"rank" integer NOT NULL,
	"option_id" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orientation_draft_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"station" varchar(10) NOT NULL,
	"draft_id" integer NOT NULL,
	"version" integer NOT NULL,
	"finalized_at" timestamp with time zone NOT NULL,
	"inputs" jsonb NOT NULL,
	"result" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orientation_drafts" (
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
CREATE TABLE "orientation_options" (
	"id" serial PRIMARY KEY NOT NULL,
	"level_code" varchar(10) NOT NULL,
	"source_stream_code" varchar(10),
	"type" varchar(30) NOT NULL,
	"target_stream_id" integer,
	"target_specialty_id" integer,
	"name_ar" varchar(150) NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orientation_overrides" (
	"id" serial PRIMARY KEY NOT NULL,
	"draft_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"phase" varchar(15) NOT NULL,
	"option_id" integer,
	"reason_ar" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orientation_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"body" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stream_profile_subjects" (
	"id" serial PRIMARY KEY NOT NULL,
	"option_id" integer NOT NULL,
	"subject_code" varchar(10) NOT NULL,
	"coefficient" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stream_profiles" (
	"option_id" integer PRIMARY KEY NOT NULL,
	"default_threshold" numeric(5, 2) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "desires" ADD CONSTRAINT "desires_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "desires" ADD CONSTRAINT "desires_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "desires" ADD CONSTRAINT "desires_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "desires" ADD CONSTRAINT "desires_option_id_orientation_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."orientation_options"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_draft_history" ADD CONSTRAINT "orientation_draft_history_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_draft_history" ADD CONSTRAINT "orientation_draft_history_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_draft_history" ADD CONSTRAINT "orientation_draft_history_draft_id_orientation_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."orientation_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_drafts" ADD CONSTRAINT "orientation_drafts_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_drafts" ADD CONSTRAINT "orientation_drafts_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_options" ADD CONSTRAINT "orientation_options_target_stream_id_streams_id_fk" FOREIGN KEY ("target_stream_id") REFERENCES "public"."streams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_options" ADD CONSTRAINT "orientation_options_target_specialty_id_specialties_id_fk" FOREIGN KEY ("target_specialty_id") REFERENCES "public"."specialties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_overrides" ADD CONSTRAINT "orientation_overrides_draft_id_orientation_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."orientation_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_overrides" ADD CONSTRAINT "orientation_overrides_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_overrides" ADD CONSTRAINT "orientation_overrides_option_id_orientation_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."orientation_options"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_settings" ADD CONSTRAINT "orientation_settings_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientation_settings" ADD CONSTRAINT "orientation_settings_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream_profile_subjects" ADD CONSTRAINT "stream_profile_subjects_option_id_stream_profiles_option_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."stream_profiles"("option_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream_profile_subjects" ADD CONSTRAINT "stream_profile_subjects_subject_code_subjects_code_fk" FOREIGN KEY ("subject_code") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream_profiles" ADD CONSTRAINT "stream_profiles_option_id_orientation_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."orientation_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "desires_adviser_year_student_rank_uq" ON "desires" USING btree ("adviser_id","school_year_id","student_id","rank");--> statement-breakpoint
CREATE UNIQUE INDEX "desires_adviser_year_student_option_uq" ON "desires" USING btree ("adviser_id","school_year_id","student_id","option_id");--> statement-breakpoint
CREATE INDEX "desires_adviser_year_idx" ON "desires" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE INDEX "orientation_draft_history_lookup_idx" ON "orientation_draft_history" USING btree ("adviser_id","school_year_id","station","finalized_at");--> statement-breakpoint
CREATE UNIQUE INDEX "orientation_drafts_adviser_year_station_uq" ON "orientation_drafts" USING btree ("adviser_id","school_year_id","station");--> statement-breakpoint
CREATE INDEX "orientation_options_level_stream_idx" ON "orientation_options" USING btree ("level_code","source_stream_code");--> statement-breakpoint
CREATE UNIQUE INDEX "orientation_overrides_draft_student_phase_uq" ON "orientation_overrides" USING btree ("draft_id","student_id","phase");--> statement-breakpoint
CREATE UNIQUE INDEX "orientation_settings_adviser_year_uq" ON "orientation_settings" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stream_profile_subjects_option_subject_uq" ON "stream_profile_subjects" USING btree ("option_id","subject_code");