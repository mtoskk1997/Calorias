CREATE TABLE "activity_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"type" text NOT NULL,
	"intensity" text,
	"minutes" double precision NOT NULL,
	"distance_km" double precision,
	"steps" integer,
	"met" double precision NOT NULL,
	"kcal" double precision NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_log_user_day_idx" ON "activity_log" USING btree ("user_id","day");