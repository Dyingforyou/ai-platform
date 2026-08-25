# Enterprise AI Platform

面向企业本地/私有化部署的通用 AI 能力平台。v0.1 将提供 Web 对话、本地 OpenAI-compatible 模型调用、版本化 Skill，以及持久化会话。

当前实现 **v0.1 MVP**：本地账号、持久化对话、SSE 流式输出、Pi Runtime、本地 OpenAI-compatible 模型和版本化 Skill 管理。

## 环境要求

- Node.js 22+
- pnpm 10.15.0（由 `packageManager` 固定）
- Docker 与 Docker Compose（用于 PostgreSQL 16）

## 快速启动

```bash
corepack enable
pnpm install
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
pnpm dev
```

打开 <http://localhost:3000>。API 健康检查位于 <http://localhost:3001/api/v1/health>，agentd 健康检查位于 <http://localhost:3002/health>。

## 质量检查

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

默认账号为 `admin` / `ChangeMe123!` 和 `alice` / `ChangeMe123!`，首次部署后必须修改密码。完整 Compose 栈可执行 `docker compose up --build`，其中包含 PostgreSQL、Mock OpenAI endpoint、API、agentd 和 Web。

## 连接本地模型

以管理员登录后打开 `/settings/models`，填写 OpenAI-compatible Base URL 和模型名并执行 Test Connection。真实运行设置 `RUNTIME_MODE=pi`；API Key 不进入数据库，只填写类似 `MODEL_API_KEY_LOCAL_QWEN` 的环境变量引用，并在服务环境中设置对应值。

## 导入 Skill

打开 `/settings/skills`，上传包含 `SKILL.md` 的 ZIP。导入版本初始为 draft，点击 Publish 后成为不可变 production 版本。创建 AgentVersion 时可绑定当前 production Skill。ZIP 路径、大小和 frontmatter 会被校验，包内容保存在 Skill Store 并按会话物化为只读文件。

完整规格见 [开发规格](doc/ENTERPRISE_AI_PLATFORM_BUILD_SPEC.md)，当前进度见 [实施状态](docs/implementation-status.md)。
