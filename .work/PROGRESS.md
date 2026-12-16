# Progress

PRD #381 · Ticket #447 cambiar-de-empresa-desde-un-desplegable · Branch: feature/447-cambiar-de-empresa-desde-un-desplegable
Step: Build › Implement · wave 3 of 3
Done in this step: wave 2: T2 (fa0f45b9), T3 (b48bdc7d), T5 (68e75fb5); the test designer fixed `watchLinkClicks` (it recorded clicks outside links); two app switcher tests that T3 turned green lost their `it.fails` in T3's commit
In progress: T4
Next: T4 (implementer): the app's switcher, the role in the account menu, the picker's role and «Crear otra empresa», texts; update `apps/web/e2e/new-version.e2e.ts`, `shell-layout.e2e.ts` and `csp-overlays.e2e.ts`, which look for the company as a link. Then Verify: reviewer spec, ui and security passes (level-1 paths), verification package, Document. Learning to propose at close: a drizzle D1 `batch()` reads rows by column name, so two selected `id` columns collide (T2 selects `members.tenantId` instead of `companies.id`).
Waiting for human: —
Open questions: —
Updated: 2026-12-16 08:30
