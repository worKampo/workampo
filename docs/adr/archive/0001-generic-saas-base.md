---
status: superseded by ADR-0097
date: 2026-11-10
---

# ADR-0001: Product: generic SaaS base

## Context

Any business will be built on this base, even different businesses per company. The model must not prevent that, but nothing is implemented for it now.

## Decision

- **Decision**: `companies`, `users` and `members` (memberships). No business logic.
- **Why**: any business will be built on this base, even different businesses per company. The model must not prevent that, but nothing is implemented for it now.

## Updates

- 2026-12-01 (the person, ticket 224): partly replaced by [ADR-0079](0079-modules.md). The core keeps no business logic; the business logic of each line of work lives in a module that a company turns on.

## Consequences

See Decision.
