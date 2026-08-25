ALTER TABLE "conversations" ADD COLUMN "type" varchar(20) DEFAULT 'agent' NOT NULL;
ALTER TABLE "conversations" ADD COLUMN "model_id" uuid;
ALTER TABLE "conversations" ADD COLUMN "system_prompt" text;
ALTER TABLE "conversations" ALTER COLUMN "agent_version_id" DROP NOT NULL;
ALTER TABLE "runs" ALTER COLUMN "agent_version_id" DROP NOT NULL;
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id");
UPDATE "conversations" c SET "model_id" = av."model_id" FROM "agent_versions" av WHERE c."agent_version_id" = av."id";
ALTER TABLE "conversations" ALTER COLUMN "model_id" SET NOT NULL;

CREATE TABLE "agent_access" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "agent_id" uuid NOT NULL REFERENCES "agents"("id") ON DELETE CASCADE,
  "granted_by" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "agent_access_user_id_agent_id_pk" PRIMARY KEY("user_id", "agent_id")
);

CREATE TABLE "conversation_skills" (
  "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "skill_version_id" uuid NOT NULL REFERENCES "skill_versions"("id"),
  CONSTRAINT "conversation_skills_conversation_id_skill_version_id_pk" PRIMARY KEY("conversation_id", "skill_version_id")
);
