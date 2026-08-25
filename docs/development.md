# Development

使用 Node.js 22+ 和 pnpm 10。执行 `pnpm dev` 会并行启动 Web（3000）、API（3001）和 agentd（3002）。

PostgreSQL 开发实例通过根目录 `compose.yaml` 启动。默认凭据仅用于本地开发，不得用于生产环境。

提交前执行：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
