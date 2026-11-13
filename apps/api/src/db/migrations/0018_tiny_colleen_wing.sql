CREATE TABLE "program_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"technical_card_id" integer,
	"title_ar" varchar(255) NOT NULL,
	"class_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"planned_start" date NOT NULL,
	"planned_end" date NOT NULL,
	"status" varchar(20) DEFAULT 'PLANNED' NOT NULL,
	"status_reason" text,
	"started_at" timestamp with time zone,
	"done_at" timestamp with time zone,
	"feedback" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "program_items" ADD CONSTRAINT "program_items_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_items" ADD CONSTRAINT "program_items_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_items" ADD CONSTRAINT "program_items_technical_card_id_technical_cards_id_fk" FOREIGN KEY ("technical_card_id") REFERENCES "public"."technical_cards"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "program_items_one_per_card" ON "program_items" USING btree ("adviser_id","school_year_id","technical_card_id") WHERE "program_items"."technical_card_id" is not null;--> statement-breakpoint
CREATE INDEX "program_items_adviser_year_idx" ON "program_items" USING btree ("adviser_id","school_year_id");