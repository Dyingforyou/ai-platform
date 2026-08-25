# ADR 0001: Runtime Adapter

## Context
平台当前选择 Pi，但业务不能绑定具体 Runtime。

## Decision
公共代码只依赖 `runtime-api`；仅 `runtime-pi` 可以引入 Pi SDK。

## Consequences
运行时事件和 Session 必须转换为平台契约，增加少量适配成本并保留替换能力。

## Status
Accepted
