import Fastify from "fastify";

const app = Fastify({ logger: true });
app.get("/health", async () => ({ service: "agentd", status: "ok" as const }));

try {
  await app.listen({
    port: Number(process.env.AGENTD_PORT ?? 3002),
    host: process.env.AGENTD_HOST ?? "0.0.0.0"
  });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
