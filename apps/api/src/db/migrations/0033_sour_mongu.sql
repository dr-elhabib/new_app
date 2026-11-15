CREATE TABLE "audiences" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "general_objectives" (
	"id" serial PRIMARY KEY NOT NULL,
	"content_ar" varchar(500) NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "human_tools" (
	"id" serial PRIMARY KEY NOT NULL,
	"first_name" varchar(100) NOT NULL,
	"last_name" varchar(100) NOT NULL,
	"address" varchar(255),
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "official_text_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "official_texts" (
	"id" serial PRIMARY KEY NOT NULL,
	"number" varchar(50) NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"date" date NOT NULL,
	"category_id" integer NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reference_card_audiences" (
	"reference_card_id" integer NOT NULL,
	"audience_id" integer NOT NULL,
	CONSTRAINT "reference_card_audiences_reference_card_id_audience_id_pk" PRIMARY KEY("reference_card_id","audience_id")
);
--> statement-breakpoint
CREATE TABLE "reference_card_diagnoses" (
	"reference_card_id" integer NOT NULL,
	"diagnosis_id" integer NOT NULL,
	CONSTRAINT "reference_card_diagnoses_reference_card_id_diagnosis_id_pk" PRIMARY KEY("reference_card_id","diagnosis_id")
);
--> statement-breakpoint
CREATE TABLE "reference_card_human_tools" (
	"reference_card_id" integer NOT NULL,
	"human_tool_id" integer NOT NULL,
	CONSTRAINT "reference_card_human_tools_reference_card_id_human_tool_id_pk" PRIMARY KEY("reference_card_id","human_tool_id")
);
--> statement-breakpoint
CREATE TABLE "reference_card_objectives" (
	"reference_card_id" integer NOT NULL,
	"objective_id" integer NOT NULL,
	CONSTRAINT "reference_card_objectives_reference_card_id_objective_id_pk" PRIMARY KEY("reference_card_id","objective_id")
);
--> statement-breakpoint
CREATE TABLE "reference_card_official_texts" (
	"reference_card_id" integer NOT NULL,
	"official_text_id" integer NOT NULL,
	CONSTRAINT "reference_card_official_texts_reference_card_id_official_text_id_pk" PRIMARY KEY("reference_card_id","official_text_id")
);
--> statement-breakpoint
CREATE TABLE "tc_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(100) NOT NULL,
	"code" varchar(20) NOT NULL,
	"name_en" varchar(100) NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tc_categories_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "technical_card_audiences" (
	"technical_card_id" integer NOT NULL,
	"audience_id" integer NOT NULL,
	CONSTRAINT "technical_card_audiences_technical_card_id_audience_id_pk" PRIMARY KEY("technical_card_id","audience_id")
);
--> statement-breakpoint
CREATE TABLE "technical_card_diagnoses" (
	"technical_card_id" integer NOT NULL,
	"diagnosis_id" integer NOT NULL,
	CONSTRAINT "technical_card_diagnoses_technical_card_id_diagnosis_id_pk" PRIMARY KEY("technical_card_id","diagnosis_id")
);
--> statement-breakpoint
CREATE TABLE "technical_card_human_tools" (
	"technical_card_id" integer NOT NULL,
	"human_tool_id" integer NOT NULL,
	CONSTRAINT "technical_card_human_tools_technical_card_id_human_tool_id_pk" PRIMARY KEY("technical_card_id","human_tool_id")
);
--> statement-breakpoint
CREATE TABLE "technical_card_objectives" (
	"technical_card_id" integer NOT NULL,
	"objective_id" integer NOT NULL,
	CONSTRAINT "technical_card_objectives_technical_card_id_objective_id_pk" PRIMARY KEY("technical_card_id","objective_id")
);
--> statement-breakpoint
CREATE TABLE "technical_card_official_texts" (
	"technical_card_id" integer NOT NULL,
	"official_text_id" integer NOT NULL,
	CONSTRAINT "technical_card_official_texts_technical_card_id_official_text_id_pk" PRIMARY KEY("technical_card_id","official_text_id")
);
--> statement-breakpoint
ALTER TABLE "reference_cards" ALTER COLUMN "category" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "technical_cards" ALTER COLUMN "category" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "reference_cards" ADD COLUMN "category_id" integer;--> statement-breakpoint
ALTER TABLE "reference_cards" ADD COLUMN "time_type" varchar(20) DEFAULT 'TEMPORARY' NOT NULL;--> statement-breakpoint
ALTER TABLE "reference_cards" ADD COLUMN "materiel_toots" text;--> statement-breakpoint
ALTER TABLE "reference_cards" ADD COLUMN "feedback" text;--> statement-breakpoint
ALTER TABLE "reference_cards" ADD COLUMN "image" varchar(500);--> statement-breakpoint
ALTER TABLE "technical_cards" ADD COLUMN "category_id" integer;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD COLUMN "time_type" varchar(20) DEFAULT 'TEMPORARY' NOT NULL;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD COLUMN "materiel_toots" text;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD COLUMN "feedback" text;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD COLUMN "image" varchar(500);--> statement-breakpoint
UPDATE "reference_cards" SET "time_type" = 'PERMANENT' WHERE "is_permanent" = true;--> statement-breakpoint
UPDATE "technical_cards" SET "time_type" = 'PERMANENT' WHERE "is_permanent" = true;--> statement-breakpoint
ALTER TABLE "official_texts" ADD CONSTRAINT "official_texts_category_id_official_text_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."official_text_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_audiences" ADD CONSTRAINT "reference_card_audiences_reference_card_id_reference_cards_id_fk" FOREIGN KEY ("reference_card_id") REFERENCES "public"."reference_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_audiences" ADD CONSTRAINT "reference_card_audiences_audience_id_audiences_id_fk" FOREIGN KEY ("audience_id") REFERENCES "public"."audiences"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_diagnoses" ADD CONSTRAINT "reference_card_diagnoses_reference_card_id_reference_cards_id_fk" FOREIGN KEY ("reference_card_id") REFERENCES "public"."reference_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_diagnoses" ADD CONSTRAINT "reference_card_diagnoses_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_human_tools" ADD CONSTRAINT "reference_card_human_tools_reference_card_id_reference_cards_id_fk" FOREIGN KEY ("reference_card_id") REFERENCES "public"."reference_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_human_tools" ADD CONSTRAINT "reference_card_human_tools_human_tool_id_human_tools_id_fk" FOREIGN KEY ("human_tool_id") REFERENCES "public"."human_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_objectives" ADD CONSTRAINT "reference_card_objectives_reference_card_id_reference_cards_id_fk" FOREIGN KEY ("reference_card_id") REFERENCES "public"."reference_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_objectives" ADD CONSTRAINT "reference_card_objectives_objective_id_general_objectives_id_fk" FOREIGN KEY ("objective_id") REFERENCES "public"."general_objectives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_official_texts" ADD CONSTRAINT "reference_card_official_texts_reference_card_id_reference_cards_id_fk" FOREIGN KEY ("reference_card_id") REFERENCES "public"."reference_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_official_texts" ADD CONSTRAINT "reference_card_official_texts_official_text_id_official_texts_id_fk" FOREIGN KEY ("official_text_id") REFERENCES "public"."official_texts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_audiences" ADD CONSTRAINT "technical_card_audiences_technical_card_id_technical_cards_id_fk" FOREIGN KEY ("technical_card_id") REFERENCES "public"."technical_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_audiences" ADD CONSTRAINT "technical_card_audiences_audience_id_audiences_id_fk" FOREIGN KEY ("audience_id") REFERENCES "public"."audiences"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_diagnoses" ADD CONSTRAINT "technical_card_diagnoses_technical_card_id_technical_cards_id_fk" FOREIGN KEY ("technical_card_id") REFERENCES "public"."technical_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_diagnoses" ADD CONSTRAINT "technical_card_diagnoses_diagnosis_id_diagnoses_id_fk" FOREIGN KEY ("diagnosis_id") REFERENCES "public"."diagnoses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_human_tools" ADD CONSTRAINT "technical_card_human_tools_technical_card_id_technical_cards_id_fk" FOREIGN KEY ("technical_card_id") REFERENCES "public"."technical_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_human_tools" ADD CONSTRAINT "technical_card_human_tools_human_tool_id_human_tools_id_fk" FOREIGN KEY ("human_tool_id") REFERENCES "public"."human_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_objectives" ADD CONSTRAINT "technical_card_objectives_technical_card_id_technical_cards_id_fk" FOREIGN KEY ("technical_card_id") REFERENCES "public"."technical_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_objectives" ADD CONSTRAINT "technical_card_objectives_objective_id_general_objectives_id_fk" FOREIGN KEY ("objective_id") REFERENCES "public"."general_objectives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_official_texts" ADD CONSTRAINT "technical_card_official_texts_technical_card_id_technical_cards_id_fk" FOREIGN KEY ("technical_card_id") REFERENCES "public"."technical_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_card_official_texts" ADD CONSTRAINT "technical_card_official_texts_official_text_id_official_texts_id_fk" FOREIGN KEY ("official_text_id") REFERENCES "public"."official_texts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ref_card_audiences_card_idx" ON "reference_card_audiences" USING btree ("reference_card_id");--> statement-breakpoint
CREATE INDEX "ref_card_diag_card_idx" ON "reference_card_diagnoses" USING btree ("reference_card_id");--> statement-breakpoint
CREATE INDEX "ref_card_human_tools_card_idx" ON "reference_card_human_tools" USING btree ("reference_card_id");--> statement-breakpoint
CREATE INDEX "ref_card_obj_card_idx" ON "reference_card_objectives" USING btree ("reference_card_id");--> statement-breakpoint
CREATE INDEX "ref_card_off_texts_card_idx" ON "reference_card_official_texts" USING btree ("reference_card_id");--> statement-breakpoint
CREATE INDEX "tech_card_audiences_card_idx" ON "technical_card_audiences" USING btree ("technical_card_id");--> statement-breakpoint
CREATE INDEX "tech_card_diag_card_idx" ON "technical_card_diagnoses" USING btree ("technical_card_id");--> statement-breakpoint
CREATE INDEX "tech_card_human_tools_card_idx" ON "technical_card_human_tools" USING btree ("technical_card_id");--> statement-breakpoint
CREATE INDEX "tech_card_obj_card_idx" ON "technical_card_objectives" USING btree ("technical_card_id");--> statement-breakpoint
CREATE INDEX "tech_card_off_texts_card_idx" ON "technical_card_official_texts" USING btree ("technical_card_id");--> statement-breakpoint
ALTER TABLE "reference_cards" ADD CONSTRAINT "reference_cards_category_id_tc_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."tc_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD CONSTRAINT "technical_cards_category_id_tc_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."tc_categories"("id") ON DELETE no action ON UPDATE no action;