-- Analysis keys replace the old script codes in OPEN_ANALYSIS step targets (decision 0.14).
-- A "?term=" suffix is kept.
CREATE TEMP TABLE analysis_key_map (old_code text PRIMARY KEY, new_key text NOT NULL);--> statement-breakpoint
INSERT INTO analysis_key_map VALUES
  ('TCE002', 'PAST_SCHOOLING'),
  ('TCE003', 'TERM_ANALYSIS'),
  ('TCG001', 'GUIDANCE_PATHWAY'),
  ('TCO001', 'STREAM_FIT'),
  ('TCO002', 'STREAM_DISTRIBUTION'),
  ('TCO005', 'EDUCATIONAL_ORGANIZATION'),
  ('TCO013', 'CLASS_COUNCIL');--> statement-breakpoint
UPDATE "reference_card_steps" s
SET "target" = m.new_key || substr(s."target", length(m.old_code) + 1)
FROM analysis_key_map m
WHERE s."kind" = 'OPEN_ANALYSIS' AND (s."target" = m.old_code OR s."target" LIKE m.old_code || '?%');--> statement-breakpoint
UPDATE "technical_card_steps" s
SET "target" = m.new_key || substr(s."target", length(m.old_code) + 1)
FROM analysis_key_map m
WHERE s."kind" = 'OPEN_ANALYSIS' AND (s."target" = m.old_code OR s."target" LIKE m.old_code || '?%');--> statement-breakpoint
UPDATE "task_step_snapshots" s
SET "target" = m.new_key || substr(s."target", length(m.old_code) + 1)
FROM analysis_key_map m
WHERE s."kind" = 'OPEN_ANALYSIS' AND (s."target" = m.old_code OR s."target" LIKE m.old_code || '?%');--> statement-breakpoint
DROP TABLE analysis_key_map;
