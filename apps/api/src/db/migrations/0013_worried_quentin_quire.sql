CREATE TABLE "card_publications" (
	"id" serial PRIMARY KEY NOT NULL,
	"reference_card_id" integer NOT NULL,
	"version" integer NOT NULL,
	"target" jsonb NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_by_user_id" integer,
	"report" jsonb DEFAULT '{"copied":0,"notified":0,"skipped":0}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reference_card_steps" (
	"id" serial PRIMARY KEY NOT NULL,
	"reference_card_id" integer NOT NULL,
	"position" integer NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"kind" varchar(30) NOT NULL,
	"target" varchar(200),
	"depends_on_positions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "reference_card_steps_card_pos_idx" UNIQUE("reference_card_id","position")
);
--> statement-breakpoint
CREATE TABLE "reference_cards" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(30) NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"category" varchar(40) NOT NULL,
	"audience" varchar(20) NOT NULL,
	"is_permanent" boolean DEFAULT false NOT NULL,
	"default_start_offset_days" integer DEFAULT 0 NOT NULL,
	"default_duration_days" integer DEFAULT 7 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"published_version" integer,
	"changelog" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reference_cards_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "card_publications" ADD CONSTRAINT "card_publications_reference_card_id_reference_cards_id_fk" FOREIGN KEY ("reference_card_id") REFERENCES "public"."reference_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_publications" ADD CONSTRAINT "card_publications_published_by_user_id_users_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_card_steps" ADD CONSTRAINT "reference_card_steps_reference_card_id_reference_cards_id_fk" FOREIGN KEY ("reference_card_id") REFERENCES "public"."reference_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "card_publications_card_idx" ON "card_publications" USING btree ("reference_card_id");--> statement-breakpoint
CREATE INDEX "reference_card_steps_card_idx" ON "reference_card_steps" USING btree ("reference_card_id");--> statement-breakpoint
CREATE INDEX "reference_cards_category_idx" ON "reference_cards" USING btree ("category");