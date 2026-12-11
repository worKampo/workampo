# .work/plan.md template

Only for size L and critical zones. Temporary file on the ticket branch; `pnpm work pr` turns it into a "Plan" comment on the PR ([ADR-0092](../../adr/0092-ticket-cycle-branches-and-flow-by-size.md)). Sections: [plan-tasks](../../procedures/plan-tasks.md#produces); the Design step is in [ADR-0092](../../adr/0092-ticket-cycle-branches-and-flow-by-size.md).

```markdown
PRD #<n> · Ticket #<n> · Branch: <branch>

## Seams and sharing
Providers the ticket touches and their adapter (with its fake and its contract suite); pure rules that go to `modules/_core/src/domain`; texts that go to `packages/i18n`; what goes to `modules/_core/src/app/use-cases`. Required: `pnpm plan:check` fails without this section.

## Data model
Tables, columns, indexes, tenancy.

## API contracts
Endpoints, request and response shapes, errors, permissions.

## Migrations
Expand/contract steps and order; what is irreversible.

## Flags
Feature flags, default state, removal criterion.

## Analytics events
Event names and properties.

## Risks
What can go wrong and how it is mitigated.
```

Technical items that follow from the UI and Security sections of the issue (for example headers, validations) go here; they do not reopen the spec. What stays relevant after the merge moves to "Decisions made" of the verification package.
