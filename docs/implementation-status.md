# Implementation Status

## Completed

- Milestone 0：pnpm monorepo、Web/API/agentd、共享包边界、Compose、文档和 ADR；
- Milestone 1：PostgreSQL/Drizzle 数据模型与迁移、本地账号认证、签名 HttpOnly Cookie、CSRF、RBAC 和限流；
- Milestone 2：会话、消息、运行、取消和 SSE 事件流，数据库负责历史记录与消息序号；
- Milestone 3：模型 CRUD/连通性测试、OpenAI-compatible 适配、Pi Runtime 隔离、模拟端点及真实 Ollama 联调；
- Milestone 4：Skill ZIP 安全导入、摘要、不可变版本、发布、运行时物化和 Skill 使用记录；
- Milestone 5：聊天、模型、Agent、Skill 管理页面，浏览器端关键路径测试，部署与运维文档；
- Node.js 22.19.0 / pnpm 10.15.0 下 lint、类型检查、单元/集成测试、生产构建和 E2E 全部通过。

## Known Environment Limitation

- 当前宿主机没有 Docker 命令，因此未在本机执行 `docker compose up`；Compose 文件已完成语法解析，数据库迁移通过嵌入式 PostgreSQL 验证，应用链路通过独立测试覆盖。

## Architecture Deviations

- 无通用 workflow 引擎；Pi 依赖仅位于 `packages/runtime-pi`；PostgreSQL 保持业务事实源；Skill 版本发布后不可变。

## Release State

v0.1 开发和可执行验证完成。详细结果见 `docs/v0.1-test-report.md`。
