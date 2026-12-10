# Progress

PRD #379 · Ticket #367 packages-server-con-la-plataforma-del · Branch: feature/367-packages-server-con-la-plataforma-del
Step: Define › Discover
Done in this step: refinement reviewed and confirmed (global-db-env and the two rules on `_shared/db/` added to the issue); imports of every file to move resolved
In progress: —
Next: once the person decides the cut, Design: `.work/plan.md` for the agreed scope, then Tasks
Waiting for human: stop 1. Moving the files as written fails the existing dependency-cruiser rule `packages-not-from-modules`: create-app, api-behaviour, problem-json, env, client-version, testing and four tests import the core (contract, identity, rate-limit, domain errors, client-version validators). Seams are design decisions ADR-0090 did not take. Also about 120 reviewable files, over 100. Proposal: this ticket moves only crypto, ids, pagination, request-origin and the D1 clients (no seams, about 55 files); a new ticket moves the rest with seams and an Update to ADR-0090.
Open questions: where the core's env schema, the api.* codes, the client-version validators and the core's test requests live once the platform leaves `_shared/`
Updated: 2026-12-10
