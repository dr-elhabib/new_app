CREATE TABLE "sub_objectives" (
	"id" serial PRIMARY KEY NOT NULL,
	"objective_id" integer NOT NULL,
	"content_ar" varchar(500) NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reference_cards" ADD COLUMN "run_month" integer;--> statement-breakpoint
ALTER TABLE "reference_cards" ADD COLUMN "run_week" integer;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD COLUMN "run_month" integer;--> statement-breakpoint
ALTER TABLE "technical_cards" ADD COLUMN "run_week" integer;--> statement-breakpoint
ALTER TABLE "sub_objectives" ADD CONSTRAINT "sub_objectives_objective_id_general_objectives_id_fk" FOREIGN KEY ("objective_id") REFERENCES "public"."general_objectives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_cards" DROP COLUMN "default_start_offset_days";--> statement-breakpoint
ALTER TABLE "reference_cards" DROP COLUMN "default_duration_days";