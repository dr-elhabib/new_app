CREATE TABLE "label_aliases" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" varchar(40) NOT NULL,
	"raw_normalized" varchar(200) NOT NULL,
	"canonical" varchar(200) NOT NULL,
	"adviser_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "label_aliases_unique" UNIQUE NULLS NOT DISTINCT("kind","raw_normalized","adviser_id")
);
--> statement-breakpoint
ALTER TABLE "label_aliases" ADD CONSTRAINT "label_aliases_adviser_id_users_id_fk" FOREIGN KEY ("adviser_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;