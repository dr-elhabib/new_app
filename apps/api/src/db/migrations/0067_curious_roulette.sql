CREATE TABLE "adviser_specialties" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_id" integer NOT NULL,
	"specialty_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "specialties" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(20) NOT NULL,
	"stream_id" integer NOT NULL,
	"name_ar" varchar(100) NOT NULL,
	"name_variants" text[] NOT NULL,
	"order_index" integer NOT NULL,
	"retired_at" timestamp with time zone,
	CONSTRAINT "specialties_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "adviser_specialties" ADD CONSTRAINT "adviser_specialties_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adviser_specialties" ADD CONSTRAINT "adviser_specialties_specialty_id_specialties_id_fk" FOREIGN KEY ("specialty_id") REFERENCES "public"."specialties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "specialties" ADD CONSTRAINT "specialties_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "adviser_specialties_unique_idx" ON "adviser_specialties" USING btree ("adviser_id","specialty_id");