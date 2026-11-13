CREATE TABLE "task_step_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"program_item_id" integer NOT NULL,
	"position" integer NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"kind" varchar(30) NOT NULL,
	"target" varchar(200),
	"depends_on_positions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"done_on" date,
	"note" text,
	"attachment_file_id" integer
);
--> statement-breakpoint
ALTER TABLE "task_step_snapshots" ADD CONSTRAINT "task_step_snapshots_program_item_id_program_items_id_fk" FOREIGN KEY ("program_item_id") REFERENCES "public"."program_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_step_snapshots" ADD CONSTRAINT "task_step_snapshots_attachment_file_id_files_id_fk" FOREIGN KEY ("attachment_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "task_step_snapshots_item_pos" ON "task_step_snapshots" USING btree ("program_item_id","position");