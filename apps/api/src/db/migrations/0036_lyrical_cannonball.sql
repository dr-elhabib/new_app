ALTER TABLE "follow_ups" DROP CONSTRAINT "follow_ups_program_item_id_program_items_id_fk";
--> statement-breakpoint
ALTER TABLE "follow_ups" DROP COLUMN "program_item_id";