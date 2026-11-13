CREATE TYPE "public"."student_sex" AS ENUM('M', 'F');--> statement-breakpoint
CREATE TYPE "public"."student_status" AS ENUM('ACTIVE', 'TRANSFERRED', 'REMOVED');--> statement-breakpoint
CREATE TABLE "classes" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"code" varchar(20) NOT NULL,
	"level" varchar(10) NOT NULL,
	"stream" varchar(20),
	"head_teacher_professor_id" integer,
	"break_slots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_adviser_year_code_idx" UNIQUE("adviser_id","school_year_id","code")
);
--> statement-breakpoint
CREATE TABLE "enrollments" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"class_id" integer NOT NULL,
	"repeating" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "enrollments_student_year_idx" UNIQUE("student_id","school_year_id")
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"matricule" varchar(30),
	"full_name" varchar(255) NOT NULL,
	"normalized_name" varchar(255) NOT NULL,
	"birth_date" date NOT NULL,
	"sex" "student_sex" NOT NULL,
	"special_needs" text,
	"health_notes" text,
	"is_orphan" boolean,
	"status" "student_status" DEFAULT 'ACTIVE' NOT NULL,
	"left_on" date,
	"sensitive_purged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "classes_year_idx" ON "classes" USING btree ("school_year_id");--> statement-breakpoint
CREATE INDEX "enrollments_class_idx" ON "enrollments" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "enrollments_year_idx" ON "enrollments" USING btree ("school_year_id");--> statement-breakpoint
CREATE INDEX "students_adviser_norm_birth_idx" ON "students" USING btree ("adviser_id","normalized_name","birth_date");--> statement-breakpoint
CREATE UNIQUE INDEX "students_adviser_matricule_idx" ON "students" USING btree ("adviser_id","matricule") WHERE matricule IS NOT NULL;