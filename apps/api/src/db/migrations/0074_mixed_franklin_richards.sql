CREATE TABLE "organization_overrides" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"station" varchar(10) NOT NULL,
	"kind" varchar(15) NOT NULL,
	"student_id" integer,
	"row_key" varchar(40),
	"field" varchar(20),
	"value" integer,
	"decision" varchar(10),
	"reason_ar" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organization_overrides_adviser_year_station_kind_target_uq" UNIQUE NULLS NOT DISTINCT("adviser_id","school_year_id","station","kind","student_id","row_key")
);
--> statement-breakpoint
CREATE TABLE "organization_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"body" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization_snapshot_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"station" varchar(10) NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"inputs_version" timestamp with time zone,
	"payload" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"school_year_id" integer NOT NULL,
	"station" varchar(10) NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"inputs_version" timestamp with time zone,
	"payload" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organization_overrides" ADD CONSTRAINT "organization_overrides_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_overrides" ADD CONSTRAINT "organization_overrides_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_overrides" ADD CONSTRAINT "organization_overrides_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_settings" ADD CONSTRAINT "organization_settings_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_settings" ADD CONSTRAINT "organization_settings_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_snapshot_history" ADD CONSTRAINT "organization_snapshot_history_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_snapshot_history" ADD CONSTRAINT "organization_snapshot_history_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_snapshots" ADD CONSTRAINT "organization_snapshots_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_snapshots" ADD CONSTRAINT "organization_snapshots_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "organization_settings_adviser_year_uq" ON "organization_settings" USING btree ("adviser_id","school_year_id");--> statement-breakpoint
CREATE INDEX "organization_snapshot_history_adviser_year_station_saved_idx" ON "organization_snapshot_history" USING btree ("adviser_id","school_year_id","station","saved_at");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_snapshots_adviser_year_station_uq" ON "organization_snapshots" USING btree ("adviser_id","school_year_id","station");