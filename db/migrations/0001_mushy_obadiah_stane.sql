CREATE TABLE "llm_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "llm_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model" text NOT NULL,
	"minute_bucket" timestamp with time zone NOT NULL,
	"day_bucket" date NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"requests" integer DEFAULT 0 NOT NULL,
	"mode" text DEFAULT 'live' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cases" ADD COLUMN "tools_planned" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "cases" ADD COLUMN "tool_overrides" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "cases" ADD COLUMN "mode" text DEFAULT 'llm' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "llm_usage_model_minute_uq" ON "llm_usage" USING btree ("model","minute_bucket");