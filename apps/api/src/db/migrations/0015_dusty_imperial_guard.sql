CREATE TABLE "interview_attendance" (
	"interview_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"present" boolean DEFAULT true NOT NULL,
	CONSTRAINT "interview_attendance_pkey" PRIMARY KEY("interview_id","student_id")
);
--> statement-breakpoint
CREATE TABLE "interviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"number" integer NOT NULL,
	"kind" varchar(20) DEFAULT 'INDIVIDUAL' NOT NULL,
	"student_id" integer,
	"group_id" integer,
	"scheduled_at" timestamp with time zone,
	"conducted_at" timestamp with time zone,
	"status" varchar(20) DEFAULT 'SCHEDULED' NOT NULL,
	"diagnosis_snapshot" jsonb,
	"ticked_support_keys" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"confidential_notes" text,
	"outcome" varchar(20),
	"next_step" text,
	"follow_up_id" integer,
	"client_submission_id" uuid,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "interview_attendance" ADD CONSTRAINT "interview_attendance_interview_id_interviews_id_fk" FOREIGN KEY ("interview_id") REFERENCES "public"."interviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_attendance" ADD CONSTRAINT "interview_attendance_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "interviews_adviser_year_number_idx" ON "interviews" USING btree ("adviser_id","school_year_id","number");--> statement-breakpoint
CREATE UNIQUE INDEX "interviews_adviser_client_sub_idx" ON "interviews" USING btree ("adviser_id","client_submission_id");--> statement-breakpoint
CREATE INDEX "interviews_adviser_year_idx" ON "interviews" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE INDEX "interviews_student_idx" ON "interviews" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "interviews_status_idx" ON "interviews" USING btree ("status");