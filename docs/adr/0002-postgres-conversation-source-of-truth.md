# ADR 0002: PostgreSQL Conversation Source of Truth

## Context
Runtime Session 无法满足服务重启后的平台历史恢复需求。

## Decision
PostgreSQL 是 Conversation、Message 和 Run 的唯一事实来源。

## Consequences
Runtime Session 是可重建投影，流式完成后由平台持久化最终消息。

## Status
Accepted
