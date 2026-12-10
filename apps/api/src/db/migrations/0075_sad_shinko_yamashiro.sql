CREATE TYPE "public"."capture_level" AS ENUM('FULL', 'TECHNICAL');--> statement-breakpoint
CREATE TYPE "public"."helpdesk_report_status" AS ENUM('OPEN', 'ANSWERED', 'SOLVED');--> statement-breakpoint
CREATE TABLE "helpdesk_chat_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"chat_id" integer NOT NULL,
	"author_user_id" integer NOT NULL,
	"body" text NOT NULL,
	"help_screen_key" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"emailed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "helpdesk_chats" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_user_id" integer NOT NULL,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"adviser_last_read_at" timestamp with time zone,
	"admin_last_read_at" timestamp with time zone,
	CONSTRAINT "helpdesk_chats_adviser_user_id_unique" UNIQUE("adviser_user_id")
);
--> statement-breakpoint
CREATE TABLE "helpdesk_report_message_files" (
	"message_id" integer NOT NULL,
	"file_id" integer NOT NULL,
	CONSTRAINT "helpdesk_report_message_files_message_id_file_id_pk" PRIMARY KEY("message_id","file_id")
);
--> statement-breakpoint
CREATE TABLE "helpdesk_report_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"report_id" integer NOT NULL,
	"author_user_id" integer NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"emailed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "helpdesk_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"adviser_user_id" integer NOT NULL,
	"subject" varchar(120) NOT NULL,
	"description" text NOT NULL,
	"status" "helpdesk_report_status" DEFAULT 'OPEN' NOT NULL,
	"capture_level" "capture_level" NOT NULL,
	"screenshot_file_id" integer,
	"snapshot_file_id" integer NOT NULL,
	"route" varchar(200),
	"help_screen_key" varchar(100),
	"app_version" varchar(40) NOT NULL,
	"error_codes" text[] DEFAULT '{}' NOT NULL,
	"dev_todo_id" integer,
	"solved_at" timestamp with time zone,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"adviser_last_read_at" timestamp with time zone,
	"admin_last_read_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "helpdesk_chat_messages" ADD CONSTRAINT "helpdesk_chat_messages_chat_id_helpdesk_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."helpdesk_chats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_chat_messages" ADD CONSTRAINT "helpdesk_chat_messages_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_chats" ADD CONSTRAINT "helpdesk_chats_adviser_user_id_users_id_fk" FOREIGN KEY ("adviser_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_report_message_files" ADD CONSTRAINT "helpdesk_report_message_files_message_id_helpdesk_report_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."helpdesk_report_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_report_message_files" ADD CONSTRAINT "helpdesk_report_message_files_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_report_messages" ADD CONSTRAINT "helpdesk_report_messages_report_id_helpdesk_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."helpdesk_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_report_messages" ADD CONSTRAINT "helpdesk_report_messages_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_reports" ADD CONSTRAINT "helpdesk_reports_adviser_user_id_users_id_fk" FOREIGN KEY ("adviser_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_reports" ADD CONSTRAINT "helpdesk_reports_screenshot_file_id_files_id_fk" FOREIGN KEY ("screenshot_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_reports" ADD CONSTRAINT "helpdesk_reports_snapshot_file_id_files_id_fk" FOREIGN KEY ("snapshot_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "helpdesk_reports" ADD CONSTRAINT "helpdesk_reports_dev_todo_id_dev_todos_id_fk" FOREIGN KEY ("dev_todo_id") REFERENCES "public"."dev_todos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "helpdesk_chat_messages_chat_id_idx" ON "helpdesk_chat_messages" USING btree ("chat_id","id");--> statement-breakpoint
CREATE INDEX "helpdesk_report_messages_report_id_idx" ON "helpdesk_report_messages" USING btree ("report_id","id");--> statement-breakpoint
CREATE INDEX "helpdesk_reports_adviser_last_msg_idx" ON "helpdesk_reports" USING btree ("adviser_user_id","last_message_at");--> statement-breakpoint
CREATE INDEX "helpdesk_reports_status_archived_idx" ON "helpdesk_reports" USING btree ("status","archived_at");