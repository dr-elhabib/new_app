CREATE TABLE "technical_card_steps" (
	"id" serial PRIMARY KEY NOT NULL,
	"technical_card_id" integer NOT NULL,
	"position" integer NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"kind" varchar(30) NOT NULL,
	"target" varchar(200),
	"depends_on_positions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"origin" varchar(20) DEFAULT 'REFERENCE' NOT NULL,
	CONSTRAINT "technical_card_steps_card_pos_idx" UNIQUE("technical_card_id","position")
);
--> statement-breakpoint
CREATE TABLE "technical_cards" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"source_card_id" integer,
	"source_version" integer,
	"is_modified" boolean DEFAULT false NOT NULL,
	"origin" varchar(20) NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"category" varchar(40) NOT NULL,
	"is_permanent" boolean DEFAULT false NOT NULL,
	"planned_start" varchar(10),
	"planned_end" varchar(10),
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "technical_card_steps" ADD CONSTRAINT "technical_card_steps_technical_card_id_technical_cards_id_fk" FOREIGN KEY ("technical_card_id") REFERENCES "public"."technical_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD CONSTRAINT "technical_cards_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD CONSTRAINT "technical_cards_source_card_id_reference_cards_id_fk" FOREIGN KEY ("source_card_id") REFERENCES "public"."reference_cards"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "technical_card_steps_card_idx" ON "technical_card_steps" USING btree ("technical_card_id");--> statement-breakpoint
CREATE INDEX "technical_cards_adviser_year_idx" ON "technical_cards" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE INDEX "technical_cards_source_idx" ON "technical_cards" USING btree ("source_card_id");