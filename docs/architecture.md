# Architecture

当前仓库采用 pnpm + TypeScript Monorepo：

- `apps/web`：Next.js Web 入口；
- `apps/api`：Fastify 平台 HTTP API；
- `apps/agentd`：Agent 执行进程；
- `packages/runtime-api`：运行时中立接口；
- `packages/runtime-pi`：唯一允许接入 Pi SDK 的边界；
- 其余 `packages/*`：配置、契约、持久化、模型、Skill、事件和测试支持。

Milestone 0 只建立可验证的边界，不实现未来里程碑的业务行为。
