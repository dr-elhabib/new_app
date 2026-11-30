CREATE TABLE "dev_todo_statuses" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" varchar(40) NOT NULL,
	"label_ar" varchar(80) NOT NULL,
	"color" varchar(20) DEFAULT 'slate' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"is_initial" boolean DEFAULT false NOT NULL,
	"is_terminal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dev_todo_statuses_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "dev_todo_events" ALTER COLUMN "from_status" SET DATA TYPE varchar(40);--> statement-breakpoint
ALTER TABLE "dev_todo_events" ALTER COLUMN "to_status" SET DATA TYPE varchar(40);--> statement-breakpoint
ALTER TABLE "dev_todos" ALTER COLUMN "status" SET DATA TYPE varchar(40);--> statement-breakpoint
CREATE INDEX "dev_todo_statuses_position_idx" ON "dev_todo_statuses" USING btree ("position");