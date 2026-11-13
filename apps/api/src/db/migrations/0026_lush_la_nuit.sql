CREATE TABLE "help_articles" (
	"id" serial PRIMARY KEY NOT NULL,
	"screen_key" varchar(60),
	"slug" varchar(80) NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"body_md" text NOT NULL,
	"category" varchar(40) NOT NULL,
	"keywords" text[] DEFAULT '{}'::text[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "help_articles_screen_key_unique" UNIQUE("screen_key"),
	CONSTRAINT "help_articles_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE INDEX "help_articles_category_idx" ON "help_articles" USING btree ("category");