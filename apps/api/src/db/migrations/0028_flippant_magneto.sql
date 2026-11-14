CREATE TABLE "curriculum" (
	"id" serial PRIMARY KEY NOT NULL,
	"subject_code" varchar(10) NOT NULL,
	"level_id" integer NOT NULL,
	"stream_id" integer,
	"coefficient" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "levels" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(10) NOT NULL,
	"name_ar" varchar(100) NOT NULL,
	"school_type" "school_type" NOT NULL,
	"order_index" integer NOT NULL,
	CONSTRAINT "levels_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "streams" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(10) NOT NULL,
	"name_ar" varchar(100) NOT NULL,
	CONSTRAINT "streams_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "curriculum" ADD CONSTRAINT "curriculum_subject_code_subjects_code_fk" FOREIGN KEY ("subject_code") REFERENCES "public"."subjects"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum" ADD CONSTRAINT "curriculum_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum" ADD CONSTRAINT "curriculum_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "curriculum_no_stream_idx" ON "curriculum" USING btree ("subject_code","level_id") WHERE "curriculum"."stream_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "curriculum_with_stream_idx" ON "curriculum" USING btree ("subject_code","level_id","stream_id") WHERE "curriculum"."stream_id" is not null;