import { buildApp } from "./app.js";
import { createDatabase } from "@enterprise-ai/db";
import { PlatformRepository } from "./repository.js";
import { OpenAICompatibleRuntimeAdapter } from "@enterprise-ai/models";
import { PiRuntimeAdapter } from "@enterprise-ai/runtime-pi";
import { FakeRuntimeAdapter } from "@enterprise-ai/testkit";

const port = Number(process.env.API_PORT ?? 3001);
const host = process.env.API_HOST ?? "0.0.0.0";

const connection=createDatabase();
const runtime=process.env.RUNTIME_MODE==='pi'?new PiRuntimeAdapter():process.env.RUNTIME_MODE==='openai'?new OpenAICompatibleRuntimeAdapter():new FakeRuntimeAdapter();
const app = buildApp({repository:new PlatformRepository(connection.sql),runtime});
app.addHook('onClose',async()=>connection.close());
try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
