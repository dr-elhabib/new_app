DROP TABLE "runs" CASCADE;--> statement-breakpoint
UPDATE "reference_card_steps" SET "kind" = 'OPEN_ANALYSIS' WHERE "kind" = 'RUN_ANALYSIS';
