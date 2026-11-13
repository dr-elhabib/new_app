CREATE TABLE "guidance_group_members" (
	"group_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guidance_group_members_group_id_student_id_pk" PRIMARY KEY("group_id","student_id")
);
--> statement-breakpoint
CREATE TABLE "guidance_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"diagnosis_id" integer,
	"source" varchar(12) NOT NULL,
	"source_ref" varchar(60),
	"source_rule_key" varchar(60),
	"description" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guidance_group_members" ADD CONSTRAINT "guidance_group_members_group_id_guidance_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."guidance_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guidance_group_members" ADD CONSTRAINT "guidance_group_members_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guidance_groups" ADD CONSTRAINT "guidance_groups_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guidance_groups" ADD CONSTRAINT "guidance_groups_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guidance_groups" ADD CONSTRAINT "guidance_groups_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guidance_groups_adviser_year_idx" ON "guidance_groups" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE UNIQUE INDEX "guidance_groups_one_per_rule" ON "guidance_groups" USING btree ("adviser_id","school_year_id","source_ref","source_rule_key") WHERE "guidance_groups"."source_ref" is not null;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_group_id_guidance_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."guidance_groups"("id") ON DELETE set null ON UPDATE no action;