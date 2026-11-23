ALTER TABLE "direction_sheds" ADD COLUMN "badge" varchar(100);--> statement-breakpoint
ALTER TABLE "direction_sheds" ADD COLUMN "badge_sub" varchar(255);--> statement-breakpoint
ALTER TABLE "direction_sheds" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "direction_sheds" ADD COLUMN "goal" varchar(150);--> statement-breakpoint
ALTER TABLE "direction_sheds" ADD COLUMN "method" varchar(150);--> statement-breakpoint
ALTER TABLE "direction_sheds" ADD COLUMN "tool" varchar(150);--> statement-breakpoint
ALTER TABLE "direction_sheds" ADD COLUMN "axes_title" varchar(150);--> statement-breakpoint
ALTER TABLE "direction_sheds" ADD COLUMN "axes" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "direction_sheds" ADD COLUMN "tip" text;--> statement-breakpoint
ALTER TABLE "required_procedures" ADD COLUMN "badge" varchar(100);--> statement-breakpoint
ALTER TABLE "required_procedures" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "required_procedures" ADD COLUMN "party" varchar(150);--> statement-breakpoint
ALTER TABLE "required_procedures" ADD COLUMN "timing" varchar(100);--> statement-breakpoint
ALTER TABLE "required_procedures" ADD COLUMN "registry" varchar(150);--> statement-breakpoint
ALTER TABLE "required_procedures" ADD COLUMN "steps" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "required_procedures" ADD COLUMN "notice" text;--> statement-breakpoint
ALTER TABLE "support_counselors" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "support_counselors" ADD COLUMN "sec1_title" varchar(150);--> statement-breakpoint
ALTER TABLE "support_counselors" ADD COLUMN "sec1_desc" text;--> statement-breakpoint
ALTER TABLE "support_counselors" ADD COLUMN "sec2_title" varchar(150);--> statement-breakpoint
ALTER TABLE "support_counselors" ADD COLUMN "sec2_desc" text;--> statement-breakpoint
ALTER TABLE "support_counselors" ADD COLUMN "notice" text;--> statement-breakpoint
ALTER TABLE "support_students" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "support_students" ADD COLUMN "sec1_title" varchar(150);--> statement-breakpoint
ALTER TABLE "support_students" ADD COLUMN "sec1_desc" text;--> statement-breakpoint
ALTER TABLE "support_students" ADD COLUMN "sec2_title" varchar(150);--> statement-breakpoint
ALTER TABLE "support_students" ADD COLUMN "sec2_desc" text;--> statement-breakpoint
ALTER TABLE "support_students" ADD COLUMN "notice" text;