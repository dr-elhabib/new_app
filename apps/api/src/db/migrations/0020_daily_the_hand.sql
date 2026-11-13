CREATE TABLE "week_slots" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"week" integer NOT NULL,
	"day" smallint NOT NULL,
	"period" smallint NOT NULL,
	"program_item_id" integer,
	"class_id" integer,
	"title_ar" varchar(255) NOT NULL,
	"note" text,
	"is_custom" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "week_slots" ADD CONSTRAINT "week_slots_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "week_slots" ADD CONSTRAINT "week_slots_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "week_slots" ADD CONSTRAINT "week_slots_program_item_id_program_items_id_fk" FOREIGN KEY ("program_item_id") REFERENCES "public"."program_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "week_slots" ADD CONSTRAINT "week_slots_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "week_slots_cell" ON "week_slots" USING btree ("adviser_id","school_year_id","week","day","period");