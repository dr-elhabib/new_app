DROP INDEX "runs_one_active";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "attestation_file_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_attestation_file_id_files_id_fk" FOREIGN KEY ("attestation_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "runs_one_active" ON "runs" USING btree ("adviser_id","school_year_id","analysis_code","term") WHERE "runs"."status" in ('QUEUED', 'RUNNING');--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "attestation_path";