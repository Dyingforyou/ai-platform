# Architecture

当前仓库采用 pnpm + TypeScript Monorepo：

- `apps/web`：Next.js 用户工作台、智能体广场和管理后台；
- `apps/api`：Fastify 平台 HTTP API、认证、授权和运行编排；
- `apps/agentd`：Agent 执行进程；
- `packages/runtime-api`：运行时中立接口；
- `packages/runtime-pi`：唯一允许接入 Pi SDK 的边界；
- `packages/db`：PostgreSQL Schema、迁移和初始化数据；
- 其余 `packages/*`：配置、契约、模型、Skill、事件和测试支持。

PostgreSQL 是用户、权限、模型配置、不可变 Agent/Skill 版本、会话、消息和运行记录的事实源。Runtime Session 是可丢弃并能由数据库状态重建的投影。

## 会话模式与权限边界

- 普通对话在创建时选择一个可用模型以及零到多个已发布 Skill，不绑定 Agent 版本；
- 智能体对话从智能体广场创建，模型、系统提示词和 Skill 均由已发布 Agent 版本固定；
- `agent_access` 是用户到智能体的显式授权边界，普通用户只能发现和使用被授权的智能体；
- 管理员负责用户生命周期、角色、智能体发布和智能体授权，管理入口不会出现在普通用户导航中。
