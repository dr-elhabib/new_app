CREATE TABLE "dev_todo_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"todo_id" integer NOT NULL,
	"event_type" varchar(30) NOT NULL,
	"from_status" varchar(20),
	"to_status" varchar(20),
	"related_todo_id" integer,
	"note" text,
	"actor_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dev_todos" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"type" varchar(20) NOT NULL,
	"status" varchar(20) NOT NULL,
	"priority" varchar(20) DEFAULT 'medium' NOT NULL,
	"parent_todo_id" integer,
	"created_by_user_id" integer,
	"reported_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dev_todo_events" ADD CONSTRAINT "dev_todo_events_todo_id_dev_todos_id_fk" FOREIGN KEY ("todo_id") REFERENCES "public"."dev_todos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev_todo_events" ADD CONSTRAINT "dev_todo_events_related_todo_id_dev_todos_id_fk" FOREIGN KEY ("related_todo_id") REFERENCES "public"."dev_todos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev_todo_events" ADD CONSTRAINT "dev_todo_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev_todos" ADD CONSTRAINT "dev_todos_parent_todo_id_dev_todos_id_fk" FOREIGN KEY ("parent_todo_id") REFERENCES "public"."dev_todos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev_todos" ADD CONSTRAINT "dev_todos_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dev_todo_events_todo_created_idx" ON "dev_todo_events" USING btree ("todo_id","created_at");--> statement-breakpoint
CREATE INDEX "dev_todos_status_priority_idx" ON "dev_todos" USING btree ("status","priority");--> statement-breakpoint
CREATE INDEX "dev_todos_type_status_idx" ON "dev_todos" USING btree ("type","status");--> statement-breakpoint
CREATE INDEX "dev_todos_parent_todo_idx" ON "dev_todos" USING btree ("parent_todo_id");