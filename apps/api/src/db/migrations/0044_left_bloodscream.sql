CREATE TABLE "interview_select_supports" (
	"id" serial PRIMARY KEY NOT NULL,
	"interview_id" integer NOT NULL,
	"diagnosis_id" integer NOT NULL,
	"support_student_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"support_counselor_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"required_procedure_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"direction_shed_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "interviews" ADD COLUMN "parent_id" integer;--> statement-breakpoint
ALTER TABLE "interview_select_supports" ADD CONSTRAINT "interview_select_supports_interview_id_interviews_id_fk" FOREIGN KEY ("interview_id") REFERENCES "public"."interviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_select_supports" ADD CONSTRAINT "interview_select_supports_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "interview_select_supports_unique" ON "interview_select_supports" USING btree ("interview_id","diagnosis_id");--> statement-breakpoint
CREATE INDEX "interview_select_supports_interview_idx" ON "interview_select_supports" USING btree ("interview_id");--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_parent_id_interviews_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."interviews"("id") ON DELETE set null ON UPDATE no action;