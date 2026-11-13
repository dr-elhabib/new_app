CREATE TABLE "adviser_supports" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"diagnosis_id" integer,
	"title_ar" varchar(255) NOT NULL,
	"body_ar" text NOT NULL,
	"suggested_at" timestamp with time zone,
	"suggestion_status" varchar(20),
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "diagnoses" (
	"id" serial PRIMARY KEY NOT NULL,
	"category_ar" varchar(100) NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"description_ar" text,
	"supports" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"legal_procedures" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"directions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adviser_supports" ADD CONSTRAINT "adviser_supports_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adviser_supports" ADD CONSTRAINT "adviser_supports_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "adviser_supports_adviser_idx" ON "adviser_supports" USING btree ("adviser_id");--> statement-breakpoint
CREATE INDEX "adviser_supports_diagnosis_idx" ON "adviser_supports" USING btree ("diagnosis_id");--> statement-breakpoint
CREATE INDEX "adviser_supports_suggestion_idx" ON "adviser_supports" USING btree ("suggestion_status");--> statement-breakpoint
CREATE INDEX "diagnoses_category_idx" ON "diagnoses" USING btree ("category_ar");