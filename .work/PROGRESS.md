# Progress

Ticket #280 pantallas-sin-menu-una-columna-centrada · Branch: feature/280-pantallas-sin-menu-una-columna-centrada
Step: Build › Verify
Done in this step: reviewer spec rounds 1-2 and ui round 1; T7 (round 1 fixes) and T8 (divider at 13 px) committed, pnpm check green; ticket scenarios: api 3/3, web 13/15
In progress: — (paused: the person adjusts the mockup and wants those changes in #280; the coordinator brings the path and the changes, also written in the issue)
Next: apply the mockup adjustments the coordinator brings as new tasks; fix the two racy protected scenarios after the person's /reopen-acceptance (one commit by the test-designer with trailer Reopen: <comment-id>): companies-91-2 (company-picker.e2e.ts:51, reads the list right after toHaveURL, since its «Has entrado como» wait was removed in Define) and companies-280-4 (card-screens.e2e.ts:186, its pre-checks and wheel run on the old code card: TanStack changes the URL before the lazy route and the account preload mount the new screen; fix: wait for the account pill after toHaveURL); then ui pass round 2, verify package (mockup path pending the person), Document, pnpm work pr (cut). Decisions: X of the sign-in card left out (the person, 2026-12-06, noted in PRD #15); unreachable «account loading» route test deleted; account menu lazy with preload for the budget; budget raised in its own commit; LabelledDivider in packages/ui content; drawer keeps white fields; pill paddings logical (flip in RTL)
Waiting for human: the adjusted mockup (path and changes); /reopen-acceptance on #280 for the two racy scenarios
Open questions: — (the X of the sign-in card: the person, 2026-12-06, «sí, sin la X por ahora, apúntalo en PRD#15»; the coordinator notes it in PRD #15; goes to the Work log as the person's decision)
Updated: 2026-12-06 19:30
