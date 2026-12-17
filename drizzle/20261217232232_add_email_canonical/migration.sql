ALTER TABLE "users" ADD COLUMN "email_canonical" text;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_canonical_key" UNIQUE("email_canonical");