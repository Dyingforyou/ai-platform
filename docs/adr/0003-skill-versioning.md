# ADR 0003: Skill Versioning

## Context
企业 Skill 必须可追踪、可回归且不能被静默覆盖。

## Decision
Skill 使用不可变版本；生产版本不得原地修改，AI 只能提出新 Candidate。

## Consequences
更新 Skill 会创建新版本并显式发布、绑定。

## Status
Accepted
