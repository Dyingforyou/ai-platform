# ADR 0005: API-first External Integration

## Context
Web 和未来 MES/ERP 都需要稳定调用平台能力。

## Decision
Web 通过版本化 HTTP API 使用平台，不直接访问 Runtime 内部实现。

## Consequences
接口需要稳定契约和一致鉴权，但可被外部系统复用。

## Status
Accepted
