CREATE TABLE "subjects" (
	"code" varchar(10) PRIMARY KEY NOT NULL,
	"name_ar" varchar(100) NOT NULL,
	"school_types" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "professor_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"professor_id" integer NOT NULL,
	"class_id" integer NOT NULL,
	"subject_code" varchar(10) NOT NULL,
	"school_year_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "professor_assignments_class_subject_year_idx" UNIQUE("class_id","subject_code","school_year_id")
);
--> statement-breakpoint
CREATE TABLE "professor_years" (
	"id" serial PRIMARY KEY NOT NULL,
	"professor_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_coordinator" boolean DEFAULT false NOT NULL,
	"free_slots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "professor_years_prof_year_idx" UNIQUE("professor_id","school_year_id")
);
--> statement-breakpoint
CREATE TABLE "professors" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"normalized_name" varchar(255) NOT NULL,
	"subject_code" varchar(10) NOT NULL,
	"phone" varchar(30),
	"email" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "professors_adviser_norm_subject_idx" UNIQUE("adviser_id","normalized_name","subject_code")
);
--> statement-breakpoint
ALTER TABLE "professor_assignments" ADD CONSTRAINT "professor_assignments_professor_id_professors_id_fk" FOREIGN KEY ("professor_id") REFERENCES "public"."professors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professor_assignments" ADD CONSTRAINT "professor_assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professor_assignments" ADD CONSTRAINT "professor_assignments_subject_code_subjects_code_fk" FOREIGN KEY ("subject_code") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professor_assignments" ADD CONSTRAINT "professor_assignments_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professor_years" ADD CONSTRAINT "professor_years_professor_id_professors_id_fk" FOREIGN KEY ("professor_id") REFERENCES "public"."professors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professor_years" ADD CONSTRAINT "professor_years_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professors" ADD CONSTRAINT "professors_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professors" ADD CONSTRAINT "professors_subject_code_subjects_code_fk" FOREIGN KEY ("subject_code") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "professor_assignments_prof_year_idx" ON "professor_assignments" USING btree ("professor_id","school_year_id");--> statement-breakpoint
CREATE INDEX "professor_assignments_year_idx" ON "professor_assignments" USING btree ("school_year_id");--> statement-breakpoint
CREATE INDEX "professor_years_year_idx" ON "professor_years" USING btree ("school_year_id");--> statement-breakpoint
CREATE INDEX "professors_adviser_idx" ON "professors" USING btree ("adviser_id");--> statement-breakpoint
INSERT INTO "subjects" ("code", "name_ar", "school_types") VALUES
('MATH', 'الرياضيات', '["PRIMARY", "MIDDLE", "SECONDARY"]'::jsonb),
('PHY', 'العلوم الفيزيائية والتكنولوجيا', '["MIDDLE", "SECONDARY"]'::jsonb),
('SVT', 'علوم الطبيعة والحياة', '["MIDDLE", "SECONDARY"]'::jsonb),
('AR', 'اللغة العربية', '["PRIMARY", "MIDDLE", "SECONDARY"]'::jsonb),
('FR', 'اللغة الفرنسية', '["PRIMARY", "MIDDLE", "SECONDARY"]'::jsonb),
('EN', 'اللغة الإنجليزية', '["MIDDLE", "SECONDARY"]'::jsonb),
('HG', 'التاريخ والجغرافيا', '["PRIMARY", "MIDDLE", "SECONDARY"]'::jsonb),
('ISL', 'التربية الإسلامية', '["PRIMARY", "MIDDLE", "SECONDARY"]'::jsonb),
('CIV', 'التربية المدنية', '["PRIMARY", "MIDDLE"]'::jsonb),
('PHIL', 'الفلسفة', '["SECONDARY"]'::jsonb),
('TECH', 'التكنولوجيا', '["SECONDARY"]'::jsonb),
('ECO', 'الاقتصاد والمانجمنت', '["SECONDARY"]'::jsonb),
('GEST', 'القانون والمالية', '["SECONDARY"]'::jsonb),
('TAM', 'اللغة الأمازيغية', '["PRIMARY", "MIDDLE", "SECONDARY"]'::jsonb),
('ART', 'التربية التشكيلية والموسيقية', '["PRIMARY", "MIDDLE"]'::jsonb),
('SPORT', 'التربية البدنية والرياضية', '["PRIMARY", "MIDDLE", "SECONDARY"]'::jsonb)
ON CONFLICT ("code") DO NOTHING;