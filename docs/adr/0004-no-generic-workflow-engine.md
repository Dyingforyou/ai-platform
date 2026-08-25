# ADR 0004: No Generic Workflow Engine

## Context
平台提供 AI 公共能力，不替代 BPM、DAG 或低代码产品。

## Decision
永久不创建通用 Workflow Engine。内置应用只能拥有其 bounded context 内的固定状态机。

## Consequences
领域流程由应用代码负责，平台 Runtime 保持通用且边界清晰。

## Status
Accepted
