# Progress

PRD #381 · Ticket #447 cambiar-de-empresa-desde-un-desplegable · Branch: feature/447-cambiar-de-empresa-desde-un-desplegable
Step: Define › Tasks (end of Tasks: cut)
Done in this step: size raised to L; UI and Security sections in the issue; `.work/plan.md` and `.work/tasks.md`; T1 (living spec, acceptance scenarios, failing tests); reviewer spec pass clean with 3 adjustments, fixed
Next: Build in a new session: wave 2 → T2 [P] T3 [P] T5 (T5 is docs, by the orchestrator), then wave 3 → T4. Notes for T3: `CompanyLink` becomes the switcher's trigger, so the ui tests using `companyLink()` (fixtures and view test-support: top-row, rail, tooltips, navigation) need updating. Notes for T4: `apps/web/e2e/new-version.e2e.ts`, `shell-layout.e2e.ts` and `csp-overlays.e2e.ts` look for the company as a link. T2: `list-my-companies.shards.int.test.ts` calls `listMyCompanies(env, { userId, page })` directly; keep that signature or update the test.
Waiting for human: —
Open questions: —
Updated: 2026-12-15 23:55
