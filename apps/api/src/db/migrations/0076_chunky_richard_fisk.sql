CREATE TABLE "review_availability_presets" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"name_ar" varchar(120) NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"slots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_card_batches" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"source_type" varchar(20) NOT NULL,
	"source_ref_id" integer,
	"reference_term" "term" NOT NULL,
	"target_term" "term" NOT NULL,
	"total_students" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_card_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"primary_min_minutes" integer DEFAULT 90 NOT NULL,
	"secondary1_min_minutes" integer DEFAULT 60 NOT NULL,
	"secondary2_min_minutes" integer DEFAULT 45 NOT NULL,
	"primary_coeff_threshold" integer DEFAULT 5 NOT NULL,
	"secondary1_coeff_threshold" integer DEFAULT 3 NOT NULL,
	"min_days_before_exam" integer DEFAULT 15 NOT NULL,
	"excluded_subject_codes" jsonb DEFAULT '["SPORT","ART","TAM"]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_card_slots" (
	"id" serial PRIMARY KEY NOT NULL,
	"review_card_id" integer NOT NULL,
	"day_of_week" integer NOT NULL,
	"start_time" varchar(5) NOT NULL,
	"end_time" varchar(5) NOT NULL,
	"subject_code" varchar(10) NOT NULL,
	"duration_minutes" integer NOT NULL,
	"task_type" varchar(20) DEFAULT 'REVISION' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_card_subjects" (
	"id" serial PRIMARY KEY NOT NULL,
	"review_card_id" integer NOT NULL,
	"subject_code" varchar(10) NOT NULL,
	"coefficient" integer NOT NULL,
	"reference_mark" numeric(5, 2),
	"weakness_score" numeric(6, 4) NOT NULL,
	"weight" numeric(8, 4) NOT NULL,
	"percentage" numeric(6, 4) NOT NULL,
	"allocated_minutes" integer NOT NULL,
	"insufficient_time" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_cards" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"batch_id" integer,
	"reference_term" "term" NOT NULL,
	"target_term" "term" NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"effective_study_days" integer NOT NULL,
	"total_weekly_minutes" integer NOT NULL,
	"availability_slots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" varchar(20) DEFAULT 'DRAFT' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "review_availability_presets" ADD CONSTRAINT "review_availability_presets_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card_batches" ADD CONSTRAINT "review_card_batches_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card_batches" ADD CONSTRAINT "review_card_batches_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card_settings" ADD CONSTRAINT "review_card_settings_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card_slots" ADD CONSTRAINT "review_card_slots_review_card_id_review_cards_id_fk" FOREIGN KEY ("review_card_id") REFERENCES "public"."review_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card_slots" ADD CONSTRAINT "review_card_slots_subject_code_subjects_code_fk" FOREIGN KEY ("subject_code") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card_subjects" ADD CONSTRAINT "review_card_subjects_review_card_id_review_cards_id_fk" FOREIGN KEY ("review_card_id") REFERENCES "public"."review_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card_subjects" ADD CONSTRAINT "review_card_subjects_subject_code_subjects_code_fk" FOREIGN KEY ("subject_code") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_cards" ADD CONSTRAINT "review_cards_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_cards" ADD CONSTRAINT "review_cards_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_cards" ADD CONSTRAINT "review_cards_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_cards" ADD CONSTRAINT "review_cards_batch_id_review_card_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."review_card_batches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "review_availability_presets_adviser_idx" ON "review_availability_presets" USING btree ("adviser_id");--> statement-breakpoint
CREATE INDEX "review_card_batches_adviser_year_idx" ON "review_card_batches" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE UNIQUE INDEX "review_card_settings_adviser_idx" ON "review_card_settings" USING btree ("adviser_id");--> statement-breakpoint
CREATE INDEX "review_card_slots_card_idx" ON "review_card_slots" USING btree ("review_card_id");--> statement-breakpoint
CREATE INDEX "review_card_subjects_card_idx" ON "review_card_subjects" USING btree ("review_card_id");--> statement-breakpoint
CREATE UNIQUE INDEX "review_cards_adviser_year_student_term_idx" ON "review_cards" USING btree ("adviser_id","school_year_id","student_id","target_term");--> statement-breakpoint
CREATE INDEX "review_cards_adviser_year_idx" ON "review_cards" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE INDEX "review_cards_batch_idx" ON "review_cards" USING btree ("batch_id");