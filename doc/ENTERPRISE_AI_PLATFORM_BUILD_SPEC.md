# Enterprise AI Platform — System Development Specification v0.3

> **目标读者**：Codex / AI Coding Agent / 平台开发工程师 / 架构师  
> **文档性质**：可直接用于创建代码仓库和实施开发的工程规格。  
> **当前版本目标**：先交付可供真实用户使用的 v0.1，而不是一次性实现完整企业级平台。  
> **产品定位**：面向企业本地/私有化部署的通用 AI 能力提供平台。平台提供统一的 Web AI 使用入口、本地模型接入、Agent Runtime、Skill 沉淀、会话持久化，并逐步建设外部系统调用、权限、审计、可溯源和受治理的 Skill 迭代能力。

---

# 0. 本次修订结论

相对于上一版方案，本版本做出以下明确调整。

## 0.1 v0.1 只做四条核心能力

第一版必须优先让真实用户能够使用，范围固定为：

1. **网页版 AI 对话**
2. **本地模型调用**
3. **Skill 能力**
4. **对话与会话持久化保存**

只有以上四条主链路全部稳定可用，v0.1 才算完成。

v0.1 不因为“企业级”三个字提前实现大量治理组件。

## 0.2 平台正式支持外部系统调用

平台必须坚持 API-first。

MES、ERP、WMS、PLM、OA、自研业务系统等可以通过平台 API 调用 AI 能力。

但 v0.1 只保证基础 API 可复用，不实现完整 Capability Marketplace。

后续版本增加稳定的 `Capability` 抽象，为外部系统提供版本化 Input/Output Contract。

## 0.3 Skill 增加受治理的自我迭代设计

Skill 必须支持版本化。

未来增加 Skill Evolution：

```text
Production Skill
      ↓
真实运行数据 / 用户反馈 / 失败案例
      ↓
AI 生成改进 Proposal
      ↓
Candidate SkillVersion
      ↓
Eval / Regression / Security Check
      ↓
Human Review
      ↓
Publish New Version
```

AI **永远不能直接修改 production Skill**。

v0.1 只实现 Skill 版本、发布、绑定、运行时加载。

Skill 自动改进在后续阶段实现。

## 0.4 明确禁止通用 Workflow 产品化，但允许平台内置固定 AI 应用

本平台**不建设 Dify 类通用 Workflow 产品**：

- 不做可视化 Workflow Builder；
- 不做用户可配置 DAG Builder；
- 不做通用 BPM；
- 不做通用工作流引擎；
- 不提供节点拖拽、连线、条件分支等低代码流程编排能力；
- 不把任意业务流程抽象成可配置 Workflow DSL。

但是，平台允许并计划提供**内置、明确边界的 AI 业务应用**。

首个规划中的内置应用为：

```text
AI Dev Pipeline
```

用于实现：

```text
禅道需求获取
→ AI 需求明确性审核
→ 开发计划与开发文档生成
→ 开发人员审核
→ AI 自动开发
→ 自动测试与测试报告
→ 用户验收
→ 受控 Git commit / push
```

`AI Dev Pipeline` 属于 Enterprise AI Platform 的产品能力，但它只是一个**固定领域应用模块**。

它可以拥有自己的业务状态和显式状态机，例如：

```text
REQUIREMENT_REVIEW
PLAN_REVIEW
DEVELOPMENT
TESTING
USER_ACCEPTANCE
DELIVERY
```

但不得将该状态机抽象成：

```text
WorkflowEngine
WorkflowNode
WorkflowGraph
Generic DAG Runtime
Visual Workflow Builder
```

平台核心继续负责：

> 安全、稳定、可治理地执行 AI 任务，以及提供 Agent、Skill、Model、Conversation、后续 Tool/Audit/Policy 等公共能力。

内置 AI 应用负责：

> 自己领域内的固定业务逻辑、状态转换、人工确认点以及与外部业务系统的集成。

该边界属于长期架构约束，不得修改。

---

# 1. 产品定义

产品暂定名：

```text
Enterprise AI Platform
```

中文定位：

```text
企业 AI 能力平台
```

平台目标不是提供一个 ChatGPT Clone，而是逐步形成：

```text
Model
+
Agent Runtime
+
Skill
+
Knowledge
+
Tool
+
Security
+
Audit
+
External AI API
```

组成的企业 AI 基础设施。

第一阶段先完成：

```text
Web
+
Local Model
+
Skill
+
Persistent Conversation
```

---

# 2. 产品边界

## 2.1 平台负责

长期范围：

```text
AI Web Portal
Agent Runtime
Model Management
Skill Management
Conversation
External AI API
Knowledge
Tool
Policy
Audit
Lineage
Artifact
Observability
Enterprise IAM Integration
Skill Evolution
Built-in AI Applications
```

其中 Built-in AI Applications 指平台官方提供、边界明确的领域应用，例如后续的 `AI Dev Pipeline`，不代表通用 Workflow 平台。

## 2.2 平台不负责

明确永久非目标：

```text
Visual Workflow Builder
Dify-style Workflow
Generic DAG Engine
Business BPM
Project Management
MES/ERP Business Logic
Generic Workflow Runtime
User-defined Workflow State Machine
Low-code Application Builder
```

平台可以被这些系统调用，但不替代这些系统。

---

# 3. 版本规划

整个产品分为四个阶段。

## Phase 1 — v0.1 User-Usable MVP

必须实现：

```text
Web Chat
Local Model
Pi Agent Runtime
Skill
Persistent Session
Persistent Messages
Basic Agent Configuration
Streaming Response
```

目标：

> 企业内部用户真的可以每天打开网页使用。

## Phase 2 — Enterprise Foundation

增加：

```text
Enterprise IAM
RBAC
External System Service Account
Capability API
Tool Gateway
Policy
Audit
Artifact
Basic Lineage
```

目标：

> AI 能力可以安全进入 MES / ERP / 研发系统。

## Phase 3 — Enterprise Governance

增加：

```text
OPA
Approval
Sandbox
DLP hooks
Advanced Lineage
OpenTelemetry
Model Quota
Model Routing
Knowledge ACL
```

目标：

> 达到受治理的企业级运行环境。

## Phase 4 — Skill Intelligence

增加：

```text
Skill Feedback
Skill Eval
Skill Candidate
Skill Evolution
Skill Regression
Skill Promotion
Skill CI/CD
```

目标：

> 企业 Skill 从静态资产升级为持续优化的 AI 能力资产。

---

# 4. v0.1 用户体验

v0.1 最重要的是这个页面能真正工作：

```text
┌──────────────────────────────────────────────────────────────┐
│ Enterprise AI                                  User: Alice   │
├─────────────────┬────────────────────────────────────────────┤
│ New Chat        │ General Assistant                          │
│                 │                                            │
│ Conversations   │ User                                       │
│ 今天销售情况怎么分析？                                       │
│ - MES 分析      │                                            │
│ - SQL 帮助      │ Assistant                                  │
│ - 周报分析      │ 我可以先使用 sales-analysis Skill...       │
│                 │                                            │
│                 │                                            │
│                 │                                            │
├─────────────────┴────────────────────────────────────────────┤
│ 输入消息...                                      Send        │
└──────────────────────────────────────────────────────────────┘
```

必须具备：

- 新建会话；
- 会话列表；
- 打开历史会话；
- 历史消息完整恢复；
- 页面刷新后不丢失；
- 服务重启后不丢失；
- 流式输出；
- 显示当前 Agent；
- 显示当前模型；
- 可选显示 Skill 使用提示；
- 支持 Markdown；
- 基本错误反馈；
- Stop Generation。

v0.1 不需要复杂 Workspace、多 Panel Trace UI 或管理员审批 UI。

---

# 5. 总体架构

```text
┌──────────────────────────────────────────────────────────┐
│                      Web Application                     │
│                                                          │
│ Conversation List                                        │
│ Chat UI                                                  │
│ Agent Selector                                           │
│ Basic Skill / Model Admin                                │
└─────────────────────────┬────────────────────────────────┘
                          │ HTTPS / SSE
                          ▼
┌──────────────────────────────────────────────────────────┐
│                     Platform API                         │
│                                                          │
│ Auth                                                     │
│ Conversation API                                         │
│ Agent API                                                │
│ Skill API                                                │
│ Model API                                                │
└─────────────────────────┬────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────┐
│                    Agent Service                         │
│                                                          │
│ ConversationService                                      │
│ AgentOrchestrator                                        │
│ RuntimeAdapter                                           │
│   └── PiRuntimeAdapter                                   │
│ SkillResolver                                            │
│ EventNormalizer                                          │
└──────────────┬─────────────────────────────┬─────────────┘
               │                             │
               ▼                             ▼
┌──────────────────────────┐     ┌─────────────────────────┐
│       Model Gateway      │     │      Skill Store        │
│                          │     │                         │
│ OpenAI-compatible API    │     │ PostgreSQL metadata     │
│ vLLM / SGLang / Ollama   │     │ filesystem packages     │
└──────────────┬───────────┘     └─────────────────────────┘
               │
               ▼
       Local LLM Endpoint

Persistent Data:

PostgreSQL
  ├── users
  ├── agents
  ├── agent_versions
  ├── models
  ├── skills
  ├── skill_versions
  ├── agent_version_skills
  ├── conversations
  ├── messages
  └── runs
```

---

# 6. 核心架构原则

以下原则从 v0.1 开始执行。

## 6.1 Pi 必须可替换

业务代码不得：

```ts
import { AgentSession } from "@earendil-works/pi-coding-agent";
```

只有：

```text
packages/runtime-pi
```

允许依赖 Pi。

其余代码只依赖：

```ts
RuntimeAdapter
```

## 6.2 Model 必须可替换

业务代码不能依赖：

```text
Qwen
DeepSeek
GLM
OpenAI
```

统一通过：

```text
ModelDefinition
ModelEndpoint
ModelGateway
```

## 6.3 Conversation 是平台数据

Pi 自己的 JSONL Session 不能作为平台数据库的唯一事实来源。

平台 PostgreSQL 才是：

```text
Source of Truth
```

Pi Session 只是：

```text
Runtime State
```

## 6.4 Skill 是版本化企业资产

任何发布 Skill 都必须：

```text
Skill
└── SkillVersion
```

生产版本不可直接修改。

## 6.5 API-first

Web 本身也通过 API 使用平台。

这样 MES / ERP / 自研系统后续可以复用同样的平台能力。

## 6.6 不做通用 Workflow 平台

任何开发者不得在平台公共能力层增加：

```text
WorkflowEngine
WorkflowNode
WorkflowGraph
GenericDAGBuilder
VisualWorkflowBuilder
WorkflowDSL
```

作为可复用、可配置的通用流程产品。

允许平台内置应用在自己的 bounded context 内使用普通业务状态机。例如：

```text
apps/ai-dev-pipeline
  └── domain/state-machine.ts
```

该状态机只能表达 AI Dev Pipeline 自己的固定生命周期，不能成为其他业务复用的 Workflow Engine。

---

# 7. 技术栈

## 7.1 Monorepo

```text
pnpm workspace
TypeScript
Node.js 22+
```

## 7.2 Web

```text
Next.js
React
Tailwind CSS
TanStack Query
Zod
```

如有必要：

```text
shadcn/ui
```

可以使用，但不得让 UI 框架绑死核心逻辑。

## 7.3 Backend

```text
Fastify
Zod
Drizzle ORM
PostgreSQL 16+
```

## 7.4 Agent

当前使用：

```text
@earendil-works/pi-coding-agent
@earendil-works/pi-agent-core
@earendil-works/pi-ai
```

Pi 只存在于 Runtime Adapter。

## 7.5 本地模型

第一版必须支持 OpenAI-compatible endpoint。

优先验证：

```text
vLLM
SGLang
Ollama
```

只要 endpoint 能提供兼容 Chat/Responses 能力即可。

## 7.6 v0.1 不强制引入

不要为了未来架构过度搭建：

```text
Redis
Kafka
NATS
OPA
Keycloak
Vault
MinIO
ClickHouse
OpenSearch
Kubernetes
```

如果实际代码不需要，不要引入。

v0.1 的基础运行环境：

```text
Web
API
Agent Service
PostgreSQL
Local LLM
```

即可。

---

# 8. Monorepo 结构

Codex 必须创建：

```text
enterprise-ai-platform/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── chat/
│   │   │   ├── conversations/
│   │   │   └── settings/
│   │   └── lib/
│   │
│   ├── api/
│   │   └── src/
│   │       ├── routes/
│   │       ├── middleware/
│   │       └── server.ts
│   │
│   └── agentd/
│       └── src/
│           ├── orchestrator/
│           ├── conversation/
│           ├── runtime/
│           └── worker/
│
├── packages/
│   ├── contracts/
│   ├── db/
│   ├── config/
│   ├── auth/
│   ├── runtime-api/
│   ├── runtime-pi/
│   ├── models/
│   ├── skills/
│   ├── events/
│   └── testkit/
│
├── skills/
│   └── builtin/
│       ├── general-assistant/
│       └── structured-analysis/
│
├── deploy/
│   └── docker-compose/
│
├── docs/
│   ├── architecture.md
│   ├── development.md
│   └── implementation-status.md
│
├── pnpm-workspace.yaml
├── package.json
├── tsconfig.base.json
└── ENTERPRISE_AI_PLATFORM_BUILD_SPEC.md
```

v0.1 不拆 admin 独立应用。

简单 Model / Skill 配置页面放在：

```text
apps/web/app/settings
```

`AI Dev Pipeline` 不属于 v0.1，因此 Milestone 0 **不要创建实现代码**。后续实现时放在同一平台仓库：

```text
apps/ai-dev-pipeline/
```

它是平台内置应用层模块，不是 `packages/workflow` 之类的通用基础设施。

---

# 9. Core Contracts

所有共享接口放在：

```text
packages/contracts
packages/runtime-api
```

---

## 9.1 User

```ts
export interface User {
  id: string;
  username: string;
  displayName: string;
  role: "admin" | "user";
  status: "active" | "disabled";
  createdAt: string;
}
```

v0.1 只需要简单本地账号。

企业 OIDC 后续实现。

---

## 9.2 ModelDefinition

```ts
export interface ModelDefinition {
  id: string;
  name: string;
  provider: "openai-compatible";
  modelName: string;
  baseUrl: string;
  apiKeyRef?: string;
  contextWindow?: number;
  enabled: boolean;
}
```

不要把 API key 明文返回给 Web。

---

## 9.3 AgentDefinition

```ts
export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  currentVersionId: string;
  enabled: boolean;
}
```

---

## 9.4 AgentVersion

```ts
export interface AgentVersion {
  id: string;
  agentId: string;
  version: number;
  modelId: string;
  systemPrompt: string;
  createdAt: string;
}
```

AgentVersion 一旦发布不可修改。

---

## 9.5 Conversation

```ts
export interface Conversation {
  id: string;
  userId: string;
  agentVersionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string | null;
}
```

---

## 9.6 Message

```ts
export type MessageRole =
  | "user"
  | "assistant"
  | "system"
  | "tool";

export interface Message {
  id: string;
  conversationId: string;
  runId: string | null;
  role: MessageRole;
  content: unknown;
  sequence: number;
  createdAt: string;
}
```

v0.1 允许 `content` 存 JSONB。

统一格式：

```ts
type MessageContent =
  | {
      type: "text";
      text: string;
    }
  | {
      type: "tool";
      toolName: string;
      input?: unknown;
      output?: unknown;
    }
  | {
      type: "skill";
      skillId: string;
      skillVersionId: string;
    };
```

---

## 9.7 Run

```ts
export type RunStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface Run {
  id: string;
  conversationId: string;
  userMessageId: string;
  agentVersionId: string;
  modelId: string;
  status: RunStatus;
  errorCode: string | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}
```

---

# 10. RuntimeAdapter

平台不能让业务层依赖 Pi。

接口：

```ts
export interface RuntimeSessionInput {
  conversationId: string;
  agentVersion: {
    id: string;
    systemPrompt: string;
  };
  model: RuntimeModelSpec;
  skills: RuntimeSkillSpec[];
  history: RuntimeMessage[];
}

export interface RuntimeRunInput {
  runId: string;
  message: string;
}

export interface RuntimeAdapter {
  createSession(
    input: RuntimeSessionInput
  ): Promise<RuntimeSession>;

  run(
    session: RuntimeSession,
    input: RuntimeRunInput
  ): AsyncIterable<RuntimeEvent>;

  abort(
    session: RuntimeSession,
    runId: string
  ): Promise<void>;

  dispose(
    session: RuntimeSession
  ): Promise<void>;
}
```

RuntimeSession 必须是 opaque object：

```ts
export interface RuntimeSession {
  runtime: string;
  runtimeSessionId: string;
  state: unknown;
}
```

调用方不得读取 Pi 内部字段。

---

# 11. PiRuntimeAdapter

Pi 当前用于：

```text
Agent Loop
Tool Calling Foundation
Model Invocation
Skill Resource Loading
Streaming Agent Events
Context Management
```

当前 Pi SDK 提供 `createAgentSession()`，并允许自定义 UI / 自动化集成。

平台通过：

```text
packages/runtime-pi
```

集成。

禁止：

```text
apps/api -> Pi
apps/web -> Pi
apps/agentd -> Pi direct import
packages/db -> Pi
```

只允许：

```text
runtime-pi -> Pi
```

---

## 11.1 Pi Session 创建策略

逻辑：

```text
Conversation
    ↓
load AgentVersion
    ↓
load Model
    ↓
resolve SkillVersions
    ↓
load recent/history Messages
    ↓
PiRuntimeAdapter.createSession
```

伪代码：

```ts
const { session } = await createAgentSession({
  model: resolvedPiModel,
  sessionManager: SessionManager.inMemory(),
  resourceLoader,
});
```

v0.1 平台不依赖 Pi 自带 JSONL 做持久化。

理由：

```text
Platform DB = authoritative history
Pi Session = ephemeral runtime projection
```

服务重启后：

```text
PostgreSQL Messages
      ↓
RuntimeMessage[]
      ↓
rebuild Pi session context
```

---

## 11.2 Pi Event 标准化

Pi event 不能直接暴露给 Web。

必须转换成：

```ts
export type RuntimeEvent =
  | {
      type: "run.started";
      runId: string;
    }
  | {
      type: "assistant.delta";
      runId: string;
      delta: string;
    }
  | {
      type: "assistant.completed";
      runId: string;
      text: string;
    }
  | {
      type: "skill.used";
      runId: string;
      skillId: string;
      skillVersionId: string;
    }
  | {
      type: "runtime.error";
      runId: string;
      code: string;
      message: string;
    }
  | {
      type: "run.completed";
      runId: string;
    };
```

未来 Pi event 变化不影响客户端。

---

# 12. Local Model

v0.1 必须优先打通本地模型。

部署拓扑：

```text
PiRuntimeAdapter
      ↓
Model Adapter
      ↓
OpenAI-compatible HTTP
      ↓
vLLM / SGLang / Ollama
      ↓
Local Model
```

---

## 12.1 Model 配置

管理员页面支持：

```text
Name
Base URL
Model Name
API Key（可选）
Context Window（可选）
Enabled
```

例如：

```text
Name:
  Qwen Local

Base URL:
  http://vllm:8000/v1

Model Name:
  Qwen/Qwen3-32B

API Key:
  empty
```

---

## 12.2 Connection Test

必须提供：

```http
POST /api/v1/admin/models/:id/test
```

测试内容：

1. Endpoint 是否可连接；
2. Model 是否存在；
3. 简单 completion 是否成功；
4. 返回 latency；
5. 返回错误信息但不得泄露 credential。

---

## 12.3 Credential

DB 不能长期存明文 API Key。

v0.1 可采用：

```text
MODEL_API_KEY_<MODEL_ID>
```

环境变量引用。

DB 只存：

```text
api_key_ref
```

后续替换 Vault。

---

# 13. Conversation Persistence

这是 v0.1 核心能力，不得依赖浏览器 LocalStorage。

---

## 13.1 Source of Truth

所有会话必须保存 PostgreSQL：

```text
conversation
message
run
```

Web 页面刷新：

```text
GET /conversations/:id
GET /conversations/:id/messages
```

恢复。

Agent 服务重启：

```text
load history from PostgreSQL
```

恢复上下文。

---

## 13.2 Conversation Title

新会话：

```text
New Conversation
```

第一轮完成后异步生成标题。

v0.1 可以：

```text
使用用户第一条消息前 32 字符
```

作为简单标题。

不要为了标题额外阻塞一次模型请求。

---

## 13.3 Message 写入顺序

用户发送消息：

```text
BEGIN TX

insert user message
insert run(status=queued)

COMMIT
```

然后运行 Agent。

Assistant streaming 时不要每个 token 写 DB。

内存聚合：

```text
delta
delta
delta
```

结束后一次写：

```text
assistant final message
```

状态：

```text
run.completed
```

异常：

```text
run.failed
```

用户消息仍保留。

---

## 13.4 Sequence

同一 conversation：

```text
sequence BIGINT
```

必须严格递增。

数据库唯一约束：

```text
UNIQUE(conversation_id, sequence)
```

---

## 13.5 Context Rebuild

v0.1：

```text
conversation messages
      ↓
全部读取
      ↓
Runtime history
```

直到预计超过模型 context。

如果超过：

```text
只取最近 N messages
```

并留下 TODO：

```text
Context Compaction Phase 2
```

不要在 v0.1 实现复杂长期记忆。

---

# 14. Skill System

Skill 是平台 v0.1 的第二个核心能力。

---

## 14.1 Skill 标准

基础兼容 Agent Skills 风格：

```text
my-skill/
├── SKILL.md
├── references/
├── scripts/
└── assets/
```

至少要求：

```text
SKILL.md
```

示例：

```md
---
name: sql-analysis
description: Analyze SQL queries, database schemas and query performance.
---

# SQL Analysis

When this skill is relevant:

1. Inspect the available schema.
2. Explain assumptions.
3. Prefer read-only analysis.
4. Return actionable suggestions.
```

---

## 14.2 企业元数据

支持可选：

```text
enterprise.yaml
```

v0.1：

```yaml
apiVersion: enterprise-ai/v1alpha1
kind: SkillMetadata

id: database.sql-analysis
version: 1.0.0
owner: platform

release:
  status: production
```

v0.1 不实现复杂 permission manifest。

字段必须预留：

```yaml
permissions: {}
risk: {}
runtime: {}
evaluation: {}
```

后续再使用。

---

## 14.3 Skill 数据模型

```text
Skill
  id
  key
  name
  description
  owner
  created_at

SkillVersion
  id
  skill_id
  version
  status
  skill_md
  manifest_json
  content_digest
  source_type
  created_by
  created_at
```

状态：

```text
draft
production
deprecated
disabled
```

v0.1 不需要 review 状态。

发布动作：

```text
draft → production
```

已有 production 版本不修改。

---

## 14.4 Skill Import

API：

```http
POST /api/v1/admin/skills/import
```

v0.1 接受：

```text
ZIP
```

以及开发环境：

```text
local fixture
```

必须验证：

- ZIP 解压不能 Zip Slip；
- 必须存在 SKILL.md；
- frontmatter 合法；
- name 合法；
- 内容大小限制；
- 计算 SHA-256；
- version 唯一。

---

## 14.5 Skill Binding

AgentVersion 与 SkillVersion 多对多：

```text
agent_version_skills
```

例如：

```text
General Assistant v1
 ├── general-assistant@1.0
 └── structured-analysis@1.0
```

---

## 14.6 SkillResolver

输入：

```ts
resolveSkills(agentVersionId): RuntimeSkillSpec[]
```

只返回：

```text
status = production
AND
bound to current AgentVersion
```

v0.1 不做用户级 Skill ACL。

---

## 14.7 Progressive Loading

Runtime 不应该把所有 SKILL.md 全部塞进 system prompt。

应该：

```text
启动时
→ 只让模型知道 Skill name + description

需要 Skill
→ 再加载完整 SKILL.md
```

尽量复用 Pi ResourceLoader / Skill 机制。

---

## 14.8 Runtime Skill Directory

每个 Runtime Session：

```text
/data/runtime/<conversation-id>/
  skills/
    sql-analysis/
      SKILL.md
      references/
      scripts/
      assets/
```

Materialized Skill 只读。

v0.1 scripts 不允许自动获得宿主机高权限。

如果当前实现难以提供脚本隔离：

```text
v0.1 Skill scripts disabled by default
```

纯 instructions/references Skill 必须先可用。

---

## 14.9 Skill UI

Settings 页面：

```text
Skills

[Import Skill]

SQL Analysis
  1.0.0  Production

General Assistant
  1.0.0  Production
```

Skill Detail：

```text
name
description
version
status
digest
SKILL.md preview
bound agents
```

---

# 15. Skill Evolution — 后续正式能力

本节属于正式产品架构，但不在 v0.1 开发范围。

目标：

> Skill 能够从实际使用中持续优化，但生产 Skill 永远不允许被 AI 原地修改。

---

## 15.1 Feedback Sources

未来收集：

```text
User thumbs up/down
User correction
Run failed
Agent failed to invoke skill
Wrong skill invocation
Low-quality output
Tool error
Manual review feedback
Evaluation dataset
```

---

## 15.2 数据模型

预留：

```text
SkillFeedback
SkillEvalCase
SkillEvalSuite
SkillImprovementProposal
SkillCandidate
SkillEvalRun
SkillPromotion
```

建议字段：

```ts
interface SkillFeedback {
  id: string;
  skillVersionId: string;
  runId: string | null;
  type:
    | "positive"
    | "negative"
    | "correction"
    | "failure";
  content: string | null;
  createdBy: string;
  createdAt: string;
}
```

---

## 15.3 Evolution Pipeline

```text
SkillVersion 1.3 production
        ↓
Feedback Aggregator
        ↓
Improvement Analyzer
        ↓
SkillImprovementProposal
        ↓
AI creates SkillCandidate 1.4-draft
        ↓
Static Validation
        ↓
Security Validation
        ↓
Eval Suite
        ↓
Regression Compare
        ↓
Human Review
        ↓
Publish SkillVersion 1.4
```

---

## 15.4 强制安全规则

永远禁止：

```text
production skill
  → AI direct overwrite
```

永远要求：

```text
new candidate
  → new immutable version
```

初期推广策略：

```text
AI proposes
Human publishes
```

未来可配置：

```text
Auto candidate generation
Auto eval
Manual production promotion
```

生产自动发布默认永远关闭。

---

# 16. Agent Registry

v0.1 保持简单。

---

## 16.1 Agent

```text
id
name
description
status
current_version_id
created_at
```

---

## 16.2 AgentVersion

```text
id
agent_id
version
system_prompt
model_id
created_at
```

关联：

```text
agent_version_skills
```

v0.1 不实现 Tool/Policy 绑定。

---

## 16.3 默认 Agent

Seed：

```text
General Assistant
```

System Prompt 原则：

```text
You are an enterprise AI assistant.
Use available skills when relevant.
Do not claim to have executed actions that were not actually executed.
```

不要塞大量业务知识。

业务知识进入 Skill。

---

# 17. External System Invocation

该能力属于正式架构要求。

MES、ERP、自研系统后续必须能调用平台。

---

## 17.1 v0.1 原则

v0.1 不实现完整 Capability Registry。

但所有对话能力都通过 HTTP API 暴露，因此外部程序已经可以：

```text
create conversation
send message/run
receive stream
read result
```

不得设计只能由 Web 调用的私有接口。

Web API 就是 Public Platform API 的第一版。

---

## 17.2 v0.1 基础外部调用

允许：

```http
POST /api/v1/conversations
POST /api/v1/conversations/:id/runs
GET  /api/v1/runs/:id
GET  /api/v1/conversations/:id/messages
```

这意味着后续 MES 可以直接调用。

v0.1 本地账号 token 可以用于开发验证。

---

## 17.3 Phase 2 Capability 抽象

Phase 2 增加：

```text
Capability
CapabilityVersion
Application
ServicePrincipal
```

Capability 的意义：

```text
External Stable Contract
```

而不是让 MES 绑定内部 Agent ID。

例如：

```text
quality-root-cause-analysis@v1
```

映射：

```text
AgentVersion
+
SkillVersions
+
Model policy
```

API：

```http
POST /api/v1/capabilities/:key/invoke
POST /api/v1/capabilities/:key/runs
GET  /api/v1/runs/:runId
```

---

## 17.4 Capability Contract

未来定义：

```ts
interface CapabilityVersion {
  id: string;
  capabilityId: string;
  version: string;
  agentVersionId: string;
  inputSchema: unknown;
  outputSchema: unknown;
  status: "draft" | "published" | "deprecated";
}
```

MES 依赖：

```text
Capability v1
```

而不是依赖：

```text
Pi
Qwen
Skill directory
Agent internal prompt
```

---

## 17.5 Authentication

Phase 2 增加：

```text
OAuth2 Client Credentials
Service Principal
On-behalf-of User
mTLS optional
```

禁止一个 MES 长期使用超级管理员 Token。

---

# 18. 不做通用 Workflow 引擎

必须在代码评审中把这一条当 architectural invariant。

以下公共抽象属于错误设计：

```text
packages/workflow
WorkflowEngine
GenericNode
GenericEdge
DAGRuntime
VisualEditor
WorkflowDSL
```

不允许作为平台通用能力出现。

平台后续将内置：

```text
AI Dev Pipeline
```

其建议架构：

```text
apps/ai-dev-pipeline/
   ├── zentao/
   ├── domain/
   │   ├── development-job.ts
   │   └── state-machine.ts
   ├── application/
   ├── git/
   ├── review/
   └── platform-client/
```

其中 `state-machine.ts` 是普通领域状态机，只负责固定的 AI 自动开发流程，不得演变成通用 Workflow Runtime。

AI Dev Pipeline 复用平台公共能力：

```text
runAgent()
invokeCapability()
loadSkill()
executeAITask()
```

AI Dev Pipeline 自己负责流水线状态；平台公共 Agent Runtime 不理解也不管理这些业务状态。

---

# 19. Auth v0.1

为了快速让用户用起来：

```text
Local Auth
```

表：

```text
users
password_credentials
```

密码：

```text
Argon2id
```

API：

```http
POST /api/v1/auth/login
POST /api/v1/auth/logout
GET  /api/v1/me
```

推荐：

```text
HTTP-only cookie
```

不要把长期 token 放 LocalStorage。

Seed：

```text
admin
alice
```

Phase 2 再做：

```text
OIDC
Keycloak
LDAP/AD
```

---

# 20. Database Schema

数据库：

```text
PostgreSQL
```

ORM：

```text
Drizzle
```

---

## 20.1 users

```text
id UUID PK
username VARCHAR UNIQUE NOT NULL
display_name VARCHAR NOT NULL
role VARCHAR NOT NULL
status VARCHAR NOT NULL
created_at TIMESTAMPTZ NOT NULL
updated_at TIMESTAMPTZ NOT NULL
```

---

## 20.2 password_credentials

```text
user_id UUID PK FK users
password_hash TEXT NOT NULL
updated_at TIMESTAMPTZ NOT NULL
```

---

## 20.3 models

```text
id UUID PK
name VARCHAR NOT NULL
provider VARCHAR NOT NULL
base_url TEXT NOT NULL
model_name TEXT NOT NULL
api_key_ref TEXT NULL
context_window INT NULL
enabled BOOLEAN NOT NULL
created_at TIMESTAMPTZ NOT NULL
updated_at TIMESTAMPTZ NOT NULL
```

---

## 20.4 agents

```text
id UUID PK
name VARCHAR NOT NULL
description TEXT NOT NULL
status VARCHAR NOT NULL
current_version_id UUID NULL
created_at TIMESTAMPTZ NOT NULL
updated_at TIMESTAMPTZ NOT NULL
```

---

## 20.5 agent_versions

```text
id UUID PK
agent_id UUID FK
version INT NOT NULL
system_prompt TEXT NOT NULL
model_id UUID FK
created_at TIMESTAMPTZ NOT NULL

UNIQUE(agent_id, version)
```

---

## 20.6 skills

```text
id UUID PK
skill_key VARCHAR UNIQUE NOT NULL
name VARCHAR NOT NULL
description TEXT NOT NULL
owner VARCHAR NOT NULL
created_at TIMESTAMPTZ NOT NULL
```

---

## 20.7 skill_versions

```text
id UUID PK
skill_id UUID FK
version VARCHAR NOT NULL
status VARCHAR NOT NULL
skill_md TEXT NOT NULL
manifest_json JSONB NOT NULL
content_digest VARCHAR NOT NULL
source_type VARCHAR NOT NULL
created_by UUID NULL
created_at TIMESTAMPTZ NOT NULL

UNIQUE(skill_id, version)
```

---

## 20.8 agent_version_skills

```text
agent_version_id UUID FK
skill_version_id UUID FK

PRIMARY KEY(agent_version_id, skill_version_id)
```

---

## 20.9 conversations

```text
id UUID PK
user_id UUID FK
agent_version_id UUID FK
title VARCHAR NOT NULL
created_at TIMESTAMPTZ NOT NULL
updated_at TIMESTAMPTZ NOT NULL
last_message_at TIMESTAMPTZ NULL
```

Index：

```text
(user_id, last_message_at DESC)
```

---

## 20.10 runs

```text
id UUID PK
conversation_id UUID FK
user_message_id UUID NULL
agent_version_id UUID FK
model_id UUID FK
status VARCHAR NOT NULL
error_code VARCHAR NULL
error_message TEXT NULL
started_at TIMESTAMPTZ NULL
completed_at TIMESTAMPTZ NULL
created_at TIMESTAMPTZ NOT NULL
```

---

## 20.11 messages

```text
id UUID PK
conversation_id UUID FK
run_id UUID NULL FK
role VARCHAR NOT NULL
content JSONB NOT NULL
sequence BIGINT NOT NULL
created_at TIMESTAMPTZ NOT NULL

UNIQUE(conversation_id, sequence)
```

Index：

```text
(conversation_id, sequence)
```

---

# 21. HTTP API v0.1

Prefix：

```text
/api/v1
```

所有接口返回：

```text
application/json
```

Streaming 使用：

```text
text/event-stream
```

---

## 21.1 Auth

```http
POST /auth/login
POST /auth/logout
GET  /me
```

---

## 21.2 Models

User：

```http
GET /models
```

Admin：

```http
POST /admin/models
PATCH /admin/models/:id
POST /admin/models/:id/test
```

---

## 21.3 Agents

```http
GET /agents
GET /agents/:id
```

Admin：

```http
POST /admin/agents
POST /admin/agents/:id/versions
POST /admin/agents/:id/versions/:versionId/publish
```

---

## 21.4 Skills

```http
GET /skills
GET /skills/:id
```

Admin：

```http
POST /admin/skills/import
POST /admin/skills/:id/versions/:versionId/publish
```

---

## 21.5 Conversations

```http
POST   /conversations
GET    /conversations
GET    /conversations/:id
DELETE /conversations/:id
GET    /conversations/:id/messages
```

Create：

```json
{
  "agentId": "agent_general"
}
```

Response：

```json
{
  "id": "conv_123",
  "title": "New Conversation",
  "agentVersionId": "agentv_123"
}
```

---

## 21.6 Runs

```http
POST /conversations/:conversationId/runs
GET  /runs/:runId
POST /runs/:runId/cancel
GET  /runs/:runId/events
```

Start request：

```json
{
  "message": "帮我分析这段 SQL"
}
```

Start response：

```json
{
  "runId": "run_123",
  "eventsUrl": "/api/v1/runs/run_123/events"
}
```

---

# 22. SSE Event Protocol

v0.1 优先使用 SSE，不使用 WebSocket。

理由：

```text
Chat 流式输出主要是 server → client
SSE 更简单
断线重连更简单
企业代理兼容更友好
```

Endpoint：

```http
GET /api/v1/runs/:runId/events
```

事件：

```text
run.started
assistant.delta
skill.used
assistant.completed
run.completed
run.failed
```

示例：

```text
event: assistant.delta
data: {"runId":"run_1","delta":"你好"}

event: skill.used
data: {"runId":"run_1","skillId":"database.sql-analysis","version":"1.0.0"}

event: run.completed
data: {"runId":"run_1"}
```

不得发送 Pi 原始 event。

---

# 23. AgentOrchestrator

核心类：

```ts
export class AgentOrchestrator {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly agents: AgentRepository,
    private readonly models: ModelRepository,
    private readonly skills: SkillResolver,
    private readonly runtime: RuntimeAdapter,
    private readonly events: RunEventBus,
  ) {}

  async run(input: StartRunCommand): Promise<Run> {
    // implementation
  }
}
```

执行：

```text
1. 校验 conversation ownership
2. 加载 conversation
3. 加载 AgentVersion
4. 加载 ModelDefinition
5. Resolve Skills
6. 加载 conversation history
7. 创建 user Message + Run
8. RuntimeAdapter.createSession()
9. RuntimeAdapter.run()
10. Normalize Events
11. stream to SSE
12. 聚合 assistant output
13. 保存 assistant Message
14. 更新 Run completed
15. dispose runtime session
```

异常必须：

```text
保存 run.failed
```

并返回标准错误。

---

# 24. Web Application

## 24.1 Routes

```text
/login

/chat
/chat/[conversationId]

/settings/models
/settings/skills
/settings/agents
```

Admin route 可通过 role 隐藏。

---

## 24.2 Chat Layout

Desktop：

```text
Sidebar
  New Chat
  Conversation List

Main
  Agent Header
  Messages
  Streaming Indicator
  Composer
```

Mobile：

```text
Sidebar drawer
```

---

## 24.3 Conversation Sidebar

列表按：

```text
last_message_at DESC
```

显示：

```text
title
updated time
```

支持：

```text
new
open
delete
```

v0.1 不实现 rename。

---

## 24.4 Message UI

支持：

```text
User message
Assistant message
Markdown
Code block
Streaming cursor
Skill used badge
Error message
```

v0.1 不显示完整 Chain of Thought。

---

## 24.5 Composer

支持：

```text
Enter Send
Shift+Enter newline
Stop
Disabled while request submitting
```

同一个 conversation：

```text
v0.1 同时最多 1 active run
```

---

# 25. Persistence / Concurrency Rules

## 25.1 Conversation Ownership

所有 API 必须：

```text
conversation.user_id == current_user.id
```

Admin 不默认获得查看所有用户对话内容权限。

后续审计设计再定义授权。

---

## 25.2 Single Active Run

数据库可增加：

```text
runs.status
```

启动新 Run 前查询：

```text
running/queued
```

存在则：

```text
409 CONVERSATION_BUSY
```

避免 history race。

---

## 25.3 Idempotency

`POST /runs` 支持 header：

```text
Idempotency-Key
```

v0.1 可实现简单表：

```text
request_idempotency
```

如果开发复杂，可移至 v0.1.1，但接口必须预留。

---

# 26. Security Baseline v0.1

第一版仍然必须做到基本安全。

必须：

- Argon2id password；
- HTTP-only Cookie；
- CSRF 防护；
- API input Zod validation；
- SQL 参数化；
- Skill ZIP Zip Slip 防护；
- 文件大小限制；
- credential 不进前端；
- API error 不返回 stack；
- conversation ownership check；
- admin API role check；
- 不记录模型 credential；
- 不记录完整密码；
- Rate limit 登录接口。

v0.1 不要求：

```text
OPA
DLP
Vault
WORM audit
Sandbox
```

这些 Phase 2/3 实现。

---

# 27. Logging

统一 JSON log：

```json
{
  "timestamp": "...",
  "level": "info",
  "service": "api",
  "requestId": "req_x",
  "userId": "user_x",
  "conversationId": "conv_x",
  "runId": "run_x",
  "message": "run completed"
}
```

禁止 log：

```text
password
api key
authorization header
raw credential
```

v0.1 可以记录：

```text
prompt length
response length
latency
model
status
```

默认不把所有用户对话复制到日志。

---

# 28. Error Contract

所有非 SSE API：

```json
{
  "error": {
    "code": "MODEL_UNAVAILABLE",
    "message": "Local model endpoint is unavailable",
    "requestId": "req_123"
  }
}
```

错误代码至少：

```text
UNAUTHORIZED
FORBIDDEN
NOT_FOUND
VALIDATION_ERROR
CONVERSATION_BUSY
MODEL_UNAVAILABLE
MODEL_ERROR
SKILL_INVALID
SKILL_NOT_FOUND
RUNTIME_ERROR
RUN_NOT_FOUND
RUN_CANCELLED
INTERNAL_ERROR
```

---

# 29. Testing Strategy

Codex 每个 Milestone 必须写测试。

---

## 29.1 Unit

至少：

```text
Skill parser
Skill frontmatter validation
Skill digest
Skill ZIP path validation
SkillResolver
Runtime event normalization
Conversation ownership
Message sequence allocator
Model config validation
```

---

## 29.2 Integration

使用测试 PostgreSQL。

覆盖：

```text
create conversation
save user message
save assistant message
restart-like context rebuild
conversation history order
agent version binding
skill binding
model lookup
```

---

## 29.3 FakeRuntimeAdapter

必须实现。

```ts
class FakeRuntimeAdapter implements RuntimeAdapter
```

支持：

```text
stream fixed response
emit skill.used
throw runtime error
simulate cancellation
```

大部分 API/E2E 不依赖真实 LLM。

---

## 29.4 Pi Integration

单独测试：

```text
PiRuntimeAdapter
+
local/mock OpenAI-compatible endpoint
```

验证：

```text
input
→ Pi
→ streaming
→ normalized RuntimeEvent
```

Skill integration test：

```text
bind test skill
→ ask relevant question
→ runtime successfully sees skill
```

不得要求 CI 有 GPU。

---

## 29.5 E2E

Playwright：

### E2E 1

```text
login
→ New Chat
→ send message
→ stream answer
→ refresh browser
→ message still exists
```

### E2E 2

```text
admin imports Skill
→ publishes Skill
→ binds new AgentVersion
→ user creates conversation
→ Skill is available
```

### E2E 3

```text
admin configures local model
→ test connection succeeds
→ agent uses model
```

---

# 30. Local Development

Docker Compose：

```text
postgres
mock-openai
```

应用服务本地：

```text
pnpm dev
```

可选真实模型：

```text
MODEL_BASE_URL=http://localhost:8000/v1
```

---

## 30.1 docker-compose

最低：

```yaml
services:
  postgres:
    image: postgres:16

  mock-openai:
    # test/dev mock endpoint
```

不要要求开发者本地必须启动大模型才能开发 UI/API。

---

# 31. Seed Data

## Users

```text
admin / ChangeMe123!
alice / ChangeMe123!
```

启动后 README 明确要求修改。

---

## Model

Development：

```text
Mock Local Model
http://mock-openai:8000/v1
```

---

## Skills

```text
general-assistant@1.0.0
structured-analysis@1.0.0
```

---

## Agent

```text
General Assistant v1
Model:
  Mock Local Model

Skills:
  general-assistant
  structured-analysis
```

---

# 32. v0.1 Milestones

Codex **必须按顺序执行**。

不得一次性实现全部。

---

## Milestone 0 — Repository Bootstrap

实现：

```text
pnpm monorepo
apps/web
apps/api
apps/agentd
packages/*
lint
typecheck
unit test
docker compose postgres
health endpoint
```

验收：

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm dev
```

通过。

---

## Milestone 1 — Database + Local Auth

实现：

```text
users
password_credentials
models
agents
agent_versions
skills
skill_versions
agent_version_skills
conversations
messages
runs

Drizzle migrations
seed
login/logout/me
```

验收：

```text
Alice 登录成功
未登录 API 返回 401
User 不能进入 admin API
```

---

## Milestone 2 — Persistent Conversation + Fake Runtime

实现：

```text
ConversationRepository
MessageRepository
RunRepository
RuntimeAdapter
FakeRuntimeAdapter
AgentOrchestrator
SSE Event API
Chat Web UI
Conversation Sidebar
```

验收：

```text
Alice
→ New Chat
→ message
→ Fake AI streams response
→ browser refresh
→ history preserved
→ server restart
→ history preserved
```

到这一步已经有一个没有真实 LLM 的可用 Chat 产品骨架。

---

## Milestone 3 — Local Model + Pi

实现：

```text
Model Registry
Model settings page
connection test
PiRuntimeAdapter
Pi model adapter
runtime event normalization
cancel generation
```

验收：

```text
Web
→ Pi
→ local OpenAI-compatible model
→ SSE
→ Web
```

真实本地模型至少验证一个：

```text
vLLM
or
SGLang
or
Ollama
```

---

## Milestone 4 — Skill

实现：

```text
Skill parser
Skill import
SkillVersion
publish
AgentVersion bind skill
SkillResolver
Pi Skill injection
Skill page
skill.used event
```

验收：

```text
admin import Skill
→ production
→ bind to AgentVersion
→ new conversation
→ ask relevant task
→ Pi can use/read Skill
→ chat works
→ conversation persists
```

这是 v0.1 feature complete。

---

## Milestone 5 — v0.1 Hardening

只做首发必要项：

```text
security baseline
rate limit
error handling
loading/error UX
E2E
Docker Compose production-like setup
backup docs
operations README
implementation-status
```

验收：

```text
fresh machine / VM
→ configure local model
→ docker compose / documented startup
→ login
→ chat
→ skill
→ restart
→ history still present
```

完成后发布：

```text
v0.1.0
```

---

# 33. v0.1 Definition of Done

以下全部满足才允许标记完成。

## Web

- [ ] 用户可以登录；
- [ ] 新建会话；
- [ ] 查看会话列表；
- [ ] 打开历史会话；
- [ ] 发送消息；
- [ ] 查看流式回复；
- [ ] 停止生成；
- [ ] 刷新后历史不丢。

## Local Model

- [ ] Admin 可以配置 OpenAI-compatible endpoint；
- [ ] 可以测试 endpoint；
- [ ] AgentVersion 可以绑定 Model；
- [ ] Pi 可以调用真实本地模型；
- [ ] 模型异常有可读错误。

## Skill

- [ ] 可以导入 Skill；
- [ ] 可以查看 SkillVersion；
- [ ] 可以发布 production；
- [ ] AgentVersion 可以绑定 SkillVersion；
- [ ] Runtime 可以发现 Skill；
- [ ] Skill 可被按需加载；
- [ ] 用户能看到 Skill 使用提示。

## Persistence

- [ ] Conversation 存 PostgreSQL；
- [ ] User Message 存 PostgreSQL；
- [ ] Assistant Message 存 PostgreSQL；
- [ ] Run 存 PostgreSQL；
- [ ] 页面刷新恢复；
- [ ] 服务重启恢复；
- [ ] 消息顺序稳定。

## Engineering

- [ ] lint pass；
- [ ] typecheck pass；
- [ ] unit pass；
- [ ] integration pass；
- [ ] Playwright E2E pass；
- [ ] Pi integration test pass；
- [ ] README 可以让另一位开发者独立启动系统。

---

# 34. v0.1 Demo

演示必须非常简单。

```text
1. Admin 打开 Settings / Models
2. 配置公司本地 Qwen endpoint
3. Test Connection
4. 导入一个 SQL Analysis Skill
5. 发布 Skill
6. 创建 General Assistant v2
7. 绑定 Qwen + SQL Analysis
8. Alice 登录
9. New Chat
10. 提问 SQL 优化问题
11. AI 流式回答并使用 Skill
12. 刷新浏览器
13. 历史对话完整保留
14. 重启服务
15. 再打开会话，仍完整保留
```

这就是第一版最重要的产品价值验证。

---

# 35. Phase 2 开发计划

v0.1 稳定之后再开始。

---

## 35.1 Enterprise Identity

```text
OIDC
Keycloak adapter
LDAP/AD through enterprise IAM
Group
Role
Tenant
```

---

## 35.2 External System

实现：

```text
Application
ServicePrincipal
OAuth client
Capability
CapabilityVersion
Capability Invocation API
```

支持外部调用方：

```text
MES
ERP
WMS
PLM
OA
Custom Enterprise Applications
```

`AI Dev Pipeline` 是平台内置应用，不作为“外部系统”定义；它可通过平台内部 Application Service/API 使用同一套 Agent/Skill 能力。

---

## 35.3 Tool Foundation

实现：

```text
Tool
ToolVersion
ToolRegistry
ToolBroker
```

注意：

```text
LLM
→ Tool Request
→ Platform ToolBroker
```

不能让 Runtime 任意访问企业系统。

---

## 35.4 Audit

实现：

```text
AuditEvent
Run audit
Skill audit
Model audit
Config audit
```

---

# 36. Phase 3 开发计划

实现企业治理：

```text
OPA
PolicyEngine
Approval
Sandbox
Artifact
Lineage
Knowledge ACL
OpenTelemetry
Secrets
DLP hooks
```

任何 Tool 执行最终必须：

```text
ToolBroker
   ↓
PolicyEngine
   ↓
ALLOW / DENY / APPROVAL
   ↓
Executor
```

但这些不得阻塞 v0.1。

---

# 37. Phase 4 Skill Evolution

实现：

```text
feedback collection
eval datasets
skill eval suites
candidate generation
skill diff
regression test
human promotion
skill metrics
```

UI：

```text
Skill: SQL Analysis

Production:
  v2.3

Candidate:
  v2.4-draft

Reason:
  过去 30 天 18 个低评分 Run 中，
  11 个缺少执行计划检查步骤。

Eval:
               v2.3   v2.4
success         82%    93%
false trigger    6%     3%
policy issue     0      0

[View Diff]
[Run Eval]
[Publish Candidate]
[Reject]
```

生产发布必须有人类动作。

---

# 38. Architecture Invariants

Codex 和任何后续开发者必须遵守。

1. **Pi 只能存在于 `runtime-pi`。**
2. **PostgreSQL 是 Conversation 的事实来源。**
3. **Web 不直接访问 Pi。**
4. **本地模型通过 Model abstraction。**
5. **SkillVersion 发布后不可修改。**
6. **AI 不能直接修改 production Skill。**
7. **外部系统最终通过稳定 API 调用平台。**
8. **平台永久不做 Dify 类通用 Workflow/DAG/BPM 产品；允许官方内置应用拥有自己的固定领域状态机。**
9. **平台不暴露模型 credential 给 Agent/Web。**
10. **v0.1 不为了未来企业能力提前引入复杂基础设施。**
11. **每个新能力先定义接口边界，再绑定具体实现。**
12. **任何外部库都必须能被 Adapter 替换。**

---

# 39. Codex 工作方式

Codex 在任何 Milestone 开始前：

```text
1. Read this entire file.
2. Read docs/implementation-status.md.
3. Inspect current repository.
4. Implement only the next incomplete milestone.
```

禁止：

```text
一次性实现所有 Milestones
擅自增加通用 Workflow/DAG/BPM 引擎
擅自上微服务
擅自换数据库
擅自把 Pi spread 到全项目
为了“企业级”提前引入 OPA/Kafka/K8s
```

完成 Milestone：

```text
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm test:e2e  # milestone requires
```

更新：

```text
docs/implementation-status.md
```

记录：

```text
Completed
Not Completed
Known Issues
Architecture Deviations
Next Milestone
```

---

# 40. Codex 初始 Prompt

将本文保存为：

```text
ENTERPRISE_AI_PLATFORM_BUILD_SPEC.md
```

仓库根目录。

第一次给 Codex：

```text
Read ENTERPRISE_AI_PLATFORM_BUILD_SPEC.md completely before making any changes.

You are implementing Enterprise AI Platform v0.1.

The v0.1 scope is intentionally narrow:
1. Web chat UI
2. Local model invocation
3. Skill support
4. Persistent conversations/messages

Do NOT implement Dify-like workflow products, user-configurable DAGs, BPM, visual workflow builders, generic workflow engines, OPA, complex audit, Kubernetes operators, or premature microservices. A future built-in AI Dev Pipeline may use its own domain-specific state machine, but it must never introduce a reusable workflow engine.

Architectural requirements:
- Pi must be isolated behind RuntimeAdapter.
- Only packages/runtime-pi may import Pi packages.
- PostgreSQL is the source of truth for conversations and messages.
- Skills are immutable, versioned assets.
- Web and future external systems consume platform APIs rather than runtime internals.
- The design must preserve future external-system Capability APIs and governed Skill Evolution, but these are not v0.1 implementation requirements.

Start with Milestone 0 only.

Before finishing:
- run lint
- run typecheck
- run unit tests
- update docs/implementation-status.md

Do not start Milestone 1 until Milestone 0 is complete and clean.
```

每个后续阶段：

```text
Read ENTERPRISE_AI_PLATFORM_BUILD_SPEC.md and docs/implementation-status.md.

Inspect the repository state.

Implement the next incomplete milestone only.

Do not expand the product scope.

Preserve all Architecture Invariants.

After implementation:
1. lint
2. typecheck
3. unit tests
4. integration/e2e tests required by the milestone
5. fix all failures
6. update docs/implementation-status.md
```

---

# 41. 推荐第一批 Built-in Skills

为了验证 Skill 机制，不要第一版就做复杂行业能力。

## 41.1 general-assistant

```text
通用企业助手行为指导
```

验证：

```text
skill discovery
SKILL.md loading
```

## 41.2 structured-analysis

指导模型：

```text
先列事实
再列假设
再分析
最后给结论
```

验证 instructions skill。

## 41.3 sql-analysis

可选。

验证：

```text
垂类专业 Skill
```

不要在 v0.1 为它增加真实 DB Tool。

---

# 42. 后续 MES 集成示例

该示例说明架构必须支持外部调用，但不属于 v0.1 开发任务。

MES：

```text
工单 WO-123
用户点击 AI 分析
```

Phase 2：

```http
POST /api/v1/capabilities/quality-analysis/invoke
```

平台：

```text
Capability
→ Manufacturing Agent
→ Quality Skill
→ Local Model
→ Result
```

MES 不知道：

```text
Pi
模型实现
Skill 文件位置
```

未来内部实现变化不影响 MES API。

---

# 43. 平台内置 AI Dev Pipeline 设计

AI 自动开发流水线是 Enterprise AI Platform 的**官方内置 AI 应用**，后续在平台仓库中实现，而不是独立产品。

推荐目录：

```text
apps/ai-dev-pipeline/
├── zentao/
├── domain/
│   ├── development-job.ts
│   ├── state.ts
│   └── state-machine.ts
├── application/
├── reviews/
├── testing/
├── git/
└── platform-client/
```

它负责自己的固定领域流程：

```text
自动获取未完成的最新禅道需求
        ↓
AI 审核需求是否明确
   ├── 不通过：回写禅道并结束/等待修改
   └── 通过
        ↓
AI 生成开发计划和开发文档
        ↓
开发人员审核
   ├── 不通过：重新生成/修改
   └── 通过
        ↓
AI 自动开发
        ↓
自动测试并生成测试报告
        ↓
用户验收
   ├── 不通过：进入修复循环
   └── 通过
        ↓
受控 Git commit / push
```

建议状态：

```text
NEW
REQUIREMENT_REVIEWING
REQUIREMENT_REJECTED
PLAN_GENERATING
PLAN_REVIEW_PENDING
DEVELOPMENT_RUNNING
TESTING
ACCEPTANCE_PENDING
FIX_REQUIRED
READY_TO_PUSH
COMPLETED
FAILED
```

该应用复用平台能力：

```text
Agent Runtime
Skill Registry
Model Gateway / Local Model
Conversation / Run Persistence
后续 Tool Gateway
后续 Policy / Audit / Approval / Sandbox
```

典型 AI 能力：

```text
requirement-review skill/agent
development-plan skill/agent
coding skill/agent
test-analysis skill/agent
```

重要边界：

1. `AI Dev Pipeline` 属于平台，但不是平台 Runtime Core。
2. 它拥有自己的业务表和领域状态机。
3. 不创建 `packages/workflow`。
4. 不创建通用 `WorkflowEngine/Node/Edge/DAG`。
5. 不提供用户自定义流程画布。
6. 其他内置 AI 应用不得复用其状态机作为通用编排引擎。
7. AI 只能执行当前状态允许的任务，状态迁移由应用代码控制。
8. Git push 必须经过明确的用户验收状态；未来治理能力完成后再接 Policy/Approval/Audit。

该能力**不属于 v0.1 首发范围**。v0.1 仍只完成 Web + Skill + Local Model + Persistent Conversation。

建议在 v0.1 稳定、外部系统/Tool 基础能力具备后开始开发 AI Dev Pipeline。

---

# 44. 运营与备份 v0.1

至少提供：

```text
PostgreSQL backup instructions
Skill source backup instructions
Environment configuration backup instructions
```

文档：

```text
docs/operations.md
```

必须说明：

```text
pg_dump
pg_restore
```

以及 Skill source 的恢复方式。

---

# 45. README 要求

README 第一屏必须能回答：

```text
这是什么？
第一版能做什么？
需要什么环境？
怎么启动？
怎么连接本地模型？
怎么导入 Skill？
```

Quick Start：

```bash
pnpm install
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
pnpm dev
```

然后访问：

```text
http://localhost:3000
```

不能要求用户先理解 Pi 才能启动平台。

---

# 46. Architecture Decision Records

建立：

```text
docs/adr/
```

至少写：

```text
0001-runtime-adapter.md
0002-postgres-conversation-source-of-truth.md
0003-skill-versioning.md
0004-no-generic-workflow-engine.md
0005-api-first-external-integration.md
```

每个 ADR：

```text
Context
Decision
Consequences
Status
```

这能防止未来团队重新争论已冻结边界。

---

# 47. 验收优先级

如果开发时间不足，严格按这个优先级。

```text
P0
Conversation Persistence

P0
Local Model Calling

P0
Stable Web Chat

P0
Skill Discovery / Loading

P1
Skill Admin UI

P1
Agent Admin UI

P1
Local Auth

P2
Visual polish
```

不要为了 Admin 页面视觉效果牺牲核心链路。

---

# 48. v0.1 失败条件

出现任一情况，v0.1 不允许发布：

```text
页面刷新后对话丢失
服务重启后对话丢失
Pi session 是唯一历史来源
只能调用云模型
Skill 只能硬编码进 system prompt
Skill 修改会覆盖历史 production version
Web 直接 import/调用 Pi
没有真实本地模型 integration test
同一个 conversation 并发 Run 导致消息顺序混乱
```

---

# 49. v0.1 成功定义

第一版成功不是功能很多。

成功标准是：

> 一个企业用户能够登录网页，选择一个绑定了本地模型与企业 Skill 的 Agent，连续进行真实对话；几天后再次登录仍能打开过去会话继续交流；管理员可以新增 Skill，并在不修改平台代码的情况下让 Agent 获得新的专业能力。

当这句话完整成立时，再开始做：

```text
外部系统
权限
审计
可溯源
Tool
Sandbox
Skill Evolution
```

这是本项目当前最重要的开发策略。

---

# 50. 外部实现参考

开发前确认依赖当前 API，不要依赖本文中的旧版本猜测。

Pi 当前仓库：

```text
https://github.com/earendil-works/pi
```

重点：

```text
packages/agent
packages/coding-agent
packages/coding-agent/docs/sdk.md
packages/coding-agent/docs/session-format.md
```

Agent Skills：

```text
https://agentskills.io/
```

实现时：

```text
优先兼容标准
企业扩展放 enterprise.yaml
不要 fork 标准
```

---

# 51. 最终技术判断

这套系统的第一版不要试图证明：

```text
我们能做所有企业 AI 治理。
```

第一版只需要证明：

```text
Web AI 使用体验可用
+
本地模型可用
+
Skill 可沉淀
+
Conversation 可长期保存
```

同时架构必须保证未来能够自然长成：

```text
Enterprise AI Capability Platform
```

而无需推翻：

```text
Agent Runtime
Skill Model
Conversation Model
API Contract
Model Abstraction
```

因此当前开发顺序冻结为：

```text
Web
  ↓
Persistent Conversation
  ↓
RuntimeAdapter
  ↓
Pi
  ↓
Local Model
  ↓
Skill
```

企业治理能力在产品有真实用户之后逐层补上。

