CREATE TYPE "public"."food_group" AS ENUM('protein', 'carb', 'fat', 'fruit', 'vegetable');--> statement-breakpoint
CREATE TABLE "food" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"group" "food_group" NOT NULL,
	"kcal" double precision NOT NULL,
	"protein_g" double precision NOT NULL,
	"carbs_g" double precision NOT NULL,
	"fat_g" double precision NOT NULL,
	"unit_name" text,
	"unit_g" double precision,
	"for_main" boolean DEFAULT true NOT NULL,
	"for_snack" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"source" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "food_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE INDEX "food_group_idx" ON "food" USING btree ("group","sort_order");