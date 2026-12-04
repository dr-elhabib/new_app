-- The distribution is part of the pre-orientation workspace (STREAM_FIT): STREAM_DISTRIBUTION is no
-- longer an analysis code. OPEN_ANALYSIS steps that 0024 mapped to it now open STREAM_FIT; a
-- "?term=" suffix is kept. Data only, no schema change.
UPDATE "reference_card_steps"
SET "target" = 'STREAM_FIT' || substr("target", length('STREAM_DISTRIBUTION') + 1)
WHERE "kind" = 'OPEN_ANALYSIS' AND ("target" = 'STREAM_DISTRIBUTION' OR "target" LIKE 'STREAM_DISTRIBUTION?%');--> statement-breakpoint
UPDATE "technical_card_steps"
SET "target" = 'STREAM_FIT' || substr("target", length('STREAM_DISTRIBUTION') + 1)
WHERE "kind" = 'OPEN_ANALYSIS' AND ("target" = 'STREAM_DISTRIBUTION' OR "target" LIKE 'STREAM_DISTRIBUTION?%');--> statement-breakpoint
UPDATE "task_step_snapshots"
SET "target" = 'STREAM_FIT' || substr("target", length('STREAM_DISTRIBUTION') + 1)
WHERE "kind" = 'OPEN_ANALYSIS' AND ("target" = 'STREAM_DISTRIBUTION' OR "target" LIKE 'STREAM_DISTRIBUTION?%');
