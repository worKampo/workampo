# Progress

Ticket #280 pantallas-sin-menu-una-columna-centrada · Branch: feature/280-pantallas-sin-menu-una-columna-centrada
Step: Build › Verify (round 6)
Done in this step: round 6: T9 (tests, scenarios with Reopen: 7461164356), T10 (design rules), T11 (bar, card, legal footer), T12 (avatar) committed; budget raised in its own commit (174,300 and 139,600); pnpm check green; e2e card-screens + company-picker 16/16, api session 3/3
In progress: T13: reviewer spec and ui passes, then the walk against the mockup
Next: reviewer passes on git diff master...HEAD; T13 walk at desktop, tablet, phone, light and dark against prototype screens/app/_CardLayout.dc.html + screens/shared/card.css (Login, AcceptInvite, CompanyPicker, CreateCompany, SystemPages, CheckoutReturn; `pnpm prototype`, port 8770); verify package; Document; pnpm work pr (cut). Decisions: X left out (the person, PRD #15); avatar place not padded while me loads (unreachable: beforeLoad resolves me); account menu lazy with preload; budgets raised twice in their own commits; LabelledDivider; drawer keeps white fields; companies-90-6 now looks for terms only inside main; logo.test matches the split name by textContent; CheckoutReturn company in the bar is only a CardScreen `brand` prop (the screen does not exist yet)
Waiting for human: —
Open questions: — (the X of the sign-in card: the person, 2026-12-06, «sí, sin la X por ahora, apúntalo en PRD#15»; the coordinator notes it in PRD #15; goes to the Work log as the person's decision)
Updated: 2026-12-06 21:30
