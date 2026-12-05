CREATE TABLE "workout" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"routine" text NOT NULL,
	"routine_day" text NOT NULL,
	"minutes" double precision NOT NULL,
	"activity_log_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workout_set" (
	"id" serial PRIMARY KEY NOT NULL,
	"workout_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"slot" integer NOT NULL,
	"exercise" text NOT NULL,
	"set_no" integer NOT NULL,
	"reps" integer NOT NULL,
	"weight_kg" double precision
);
--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "routine" text;--> statement-breakpoint
ALTER TABLE "workout" ADD CONSTRAINT "workout_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout" ADD CONSTRAINT "workout_activity_log_id_activity_log_id_fk" FOREIGN KEY ("activity_log_id") REFERENCES "public"."activity_log"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_set" ADD CONSTRAINT "workout_set_workout_id_workout_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workout"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_set" ADD CONSTRAINT "workout_set_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workout_user_day_idx" ON "workout" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "workout_set_user_exercise_idx" ON "workout_set" USING btree ("user_id","exercise","workout_id");