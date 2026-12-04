ALTER TABLE "classes" ADD COLUMN "stream_id" integer;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
UPDATE "classes" SET "stream_id" = "specialty_id";
