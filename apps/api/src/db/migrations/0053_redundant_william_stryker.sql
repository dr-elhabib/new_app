CREATE TABLE "diagnosis_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(100) NOT NULL,
	"description" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
