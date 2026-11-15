CREATE TABLE "diagnosis_direction_sheds" (
	"diagnosis_id" integer NOT NULL,
	"direction_shed_id" integer NOT NULL,
	CONSTRAINT "diagnosis_direction_sheds_diagnosis_id_direction_shed_id_pk" PRIMARY KEY("diagnosis_id","direction_shed_id")
);
--> statement-breakpoint
CREATE TABLE "diagnosis_required_procedures" (
	"diagnosis_id" integer NOT NULL,
	"required_procedure_id" integer NOT NULL,
	CONSTRAINT "diagnosis_required_procedures_diagnosis_id_required_procedure_id_pk" PRIMARY KEY("diagnosis_id","required_procedure_id")
);
--> statement-breakpoint
CREATE TABLE "diagnosis_support_counselors" (
	"diagnosis_id" integer NOT NULL,
	"support_counselor_id" integer NOT NULL,
	CONSTRAINT "diagnosis_support_counselors_diagnosis_id_support_counselor_id_pk" PRIMARY KEY("diagnosis_id","support_counselor_id")
);
--> statement-breakpoint
CREATE TABLE "diagnosis_support_students" (
	"diagnosis_id" integer NOT NULL,
	"support_student_id" integer NOT NULL,
	CONSTRAINT "diagnosis_support_students_diagnosis_id_support_student_id_pk" PRIMARY KEY("diagnosis_id","support_student_id")
);
--> statement-breakpoint
CREATE TABLE "direction_sheds" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "required_procedures" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_counselors" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"url" text,
	"file_name" varchar(255),
	"file_type" varchar(50),
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_students" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"url" text,
	"file_name" varchar(255),
	"file_type" varchar(50),
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "diagnosis_direction_sheds" ADD CONSTRAINT "diagnosis_direction_sheds_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnosis_direction_sheds" ADD CONSTRAINT "diagnosis_direction_sheds_direction_shed_id_direction_sheds_id_fk" FOREIGN KEY ("direction_shed_id") REFERENCES "public"."direction_sheds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnosis_required_procedures" ADD CONSTRAINT "diagnosis_required_procedures_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnosis_required_procedures" ADD CONSTRAINT "diagnosis_required_procedures_required_procedure_id_required_procedures_id_fk" FOREIGN KEY ("required_procedure_id") REFERENCES "public"."required_procedures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnosis_support_counselors" ADD CONSTRAINT "diagnosis_support_counselors_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnosis_support_counselors" ADD CONSTRAINT "diagnosis_support_counselors_support_counselor_id_support_counselors_id_fk" FOREIGN KEY ("support_counselor_id") REFERENCES "public"."support_counselors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnosis_support_students" ADD CONSTRAINT "diagnosis_support_students_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnosis_support_students" ADD CONSTRAINT "diagnosis_support_students_support_student_id_support_students_id_fk" FOREIGN KEY ("support_student_id") REFERENCES "public"."support_students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "diag_dir_shed_diag_idx" ON "diagnosis_direction_sheds" USING btree ("diagnosis_id");--> statement-breakpoint
CREATE INDEX "diag_req_proc_diag_idx" ON "diagnosis_required_procedures" USING btree ("diagnosis_id");--> statement-breakpoint
CREATE INDEX "diag_sup_counselor_diag_idx" ON "diagnosis_support_counselors" USING btree ("diagnosis_id");--> statement-breakpoint
CREATE INDEX "diag_sup_student_diag_idx" ON "diagnosis_support_students" USING btree ("diagnosis_id");