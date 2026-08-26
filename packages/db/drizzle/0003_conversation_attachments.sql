CREATE TABLE "conversation_attachments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  "filename" varchar(260) NOT NULL,
  "mime" varchar(120) NOT NULL,
  "size" integer NOT NULL,
  "storage_path" text NOT NULL,
  "kind" varchar(20) NOT NULL,
  "extracted_text" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "conversation_attachments_conversation_idx" ON "conversation_attachments" ("conversation_id");
