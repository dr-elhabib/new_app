CREATE TABLE "dev_todo_attachments" (
	"id" serial PRIMARY KEY NOT NULL,
	"todo_id" integer NOT NULL,
	"file_id" integer NOT NULL,
	"uploaded_by_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dev_todo_comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"todo_id" integer NOT NULL,
	"author_user_id" integer,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dev_todo_attachments" ADD CONSTRAINT "dev_todo_attachments_todo_id_dev_todos_id_fk" FOREIGN KEY ("todo_id") REFERENCES "public"."dev_todos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev_todo_attachments" ADD CONSTRAINT "dev_todo_attachments_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev_todo_attachments" ADD CONSTRAINT "dev_todo_attachments_uploaded_by_user_id_users_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev_todo_comments" ADD CONSTRAINT "dev_todo_comments_todo_id_dev_todos_id_fk" FOREIGN KEY ("todo_id") REFERENCES "public"."dev_todos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev_todo_comments" ADD CONSTRAINT "dev_todo_comments_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dev_todo_attachments_todo_created_idx" ON "dev_todo_attachments" USING btree ("todo_id","created_at");--> statement-breakpoint
CREATE INDEX "dev_todo_comments_todo_created_idx" ON "dev_todo_comments" USING btree ("todo_id","created_at");