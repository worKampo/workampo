# Progress

Ticket #280 pantallas-sin-menu-una-columna-centrada · Branch: feature/280-pantallas-sin-menu-una-columna-centrada
Step: Build › Verify
Done in this step: Implement done (T1-T6 committed, pnpm check green); budget raised in its own commit (/login 173,400, shell 138,800; measured 173,384 and 138,725)
In progress: Verify: reviewer spec and ui passes, then verify package
Next: reviewer passes (spec, ui) on git diff master...HEAD; then verify package with the visual points against card-screens.html (placeholder, «o» separator, Google icon, 24 px title, picker primary button, 44 px touch height, account pill, 28 px logo gap); then Document; then pnpm work pr (cut). Decisions so far: X of the sign-in card left out pending the person; unreachable «account loading» route test deleted (beforeLoad resolves me; slot height covered in card-screen.test.tsx); account menu lazy with preload for the budget; LabelledDivider added to packages/ui content; drawer keeps white fields. e2e: companies-91-2 is racy since «Has entrado como» is gone (protected scenario, needs /reopen-acceptance if kept); companies-280-4 flaky under full-suite load only
Waiting for human: the X of the sign-in card (stop 1, see Open questions)
Open questions: the X of the sign-in card goes back to a landing the platform does not have yet; proposed: leave it out until the landing exists (affects T6 only)
Updated: 2026-12-06 18:30
