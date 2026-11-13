CREATE TABLE "analysis_rules" (
	"id" serial PRIMARY KEY NOT NULL,
	"analysis" varchar(30) NOT NULL,
	"school_type" varchar(12) NOT NULL,
	"target" varchar(12) NOT NULL,
	"combine" varchar(3) NOT NULL,
	"conditions" jsonb NOT NULL,
	"diagnosis_id" integer NOT NULL,
	"propose_group" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "analysis_rules" ADD CONSTRAINT "analysis_rules_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "analysis_rules_analysis_type_idx" ON "analysis_rules" USING btree ("analysis","school_type");--> statement-breakpoint
CREATE INDEX "analysis_rules_diagnosis_idx" ON "analysis_rules" USING btree ("diagnosis_id");