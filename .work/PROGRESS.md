# Progress

Ticket #268 menos-contexto-por-ticket-build-delegado · Branch: feature/268-menos-contexto-por-ticket-build-delegado
Step: Define › Tasks
Done in this step: Discover (facts in .work/tasks.md); tasks written
In progress: T1 failing tests (test-designer)
Next: T1 by the test-designer, then wave 2 (T2 [P] T4 [P] T5 [P] T6) by implementers
Waiting for human: —
Open questions: —
Updated: 2026-12-04 22:00

Decisions made:

- Moment 1 is the issue: a chore with no Gherkin examples (refinement 2026-12-04); no living spec diff, so no spec pass on scenarios.
- Point 7: pnpm work gets the App token itself when GH_TOKEN is missing; the person's gh path inside pnpm work goes (dead once the token is always there).
- Point 8: one GraphQL query per kind (issues, PRs) for all comments, so inbox keeps reading Waiting for human of every open issue.
- Point 5: a quiet runner for pnpm check prints one line per step when green and the full output of a failing step.
- Done when, second bullet (measuring the first M or L ticket after the merge) happens after the merge, outside this PR.
