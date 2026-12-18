# Tasks — Ticket #453

| ID  | Task                                                                                                                  | Depends on | Touches                                                                                                                                                                                                                   | Size | Level    | Status |
| --- | --------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------- | ------ |
| T1  | Design docs: the rule to choose, record / form table, the three pieces, the section «+», glossary                     | —          | docs/design/patterns.md, docs/design/components.md, docs/glossary.md                                                                                                                                                      | M    | max      | done   |
| T2  | Failing tests: auto field, save bar, edit surface, read-only datum, drawer type                                       | T1         | packages/ui/src/forms/auto-field.test.tsx, packages/ui/src/forms/save-bar.test.tsx, packages/ui/src/forms/edit-surface.test.tsx, packages/ui/src/forms/data-field.test.tsx, packages/ui/src/overlays/drawer.type.test.tsx | M    | standard | done   |
| T3  | Edit surface (context with its type and read-only), read-only datum and save bar                                      | T2         | packages/ui/src/forms/edit-surface.tsx, packages/ui/src/forms/data-field.tsx, packages/ui/src/forms/save-bar.tsx, packages/ui/src/forms/form.tsx, packages/ui/src/forms/forms.ts, packages/ui/src/forms/test-support/     | M    | standard | done   |
| T4  | Auto field: the field saved on its own, its right slot, keys, ✓, errors, offline, dev warning inside a record or form | T3         | packages/ui/src/forms/auto-field.tsx, packages/ui/src/forms/forms-icons.tsx, packages/ui/src/forms/forms.ts, packages/ui/src/forms/test-support/                                                                          | M    | standard | doing  |
| T5  | Drawer with its type: focus by type, docked save bar, surface for its content; RouteDrawer passes them                | T3         | packages/ui/src/overlays/drawer.tsx, packages/ui/src/overlays/drawer-layers.ts, packages/ui/src/overlays/test-support/, modules/_core/src/app/web/_shared/drawer/route-drawer.tsx, modules/_core/src/i18n/locales/        | M    | standard | todo   |

Waves: 1 → T1 · 2 → T2 · 3 → T3 · 4 → T4 [P] T5

## Notes

- PR size: about 20 files (5 test files, 6 source files, 2 drawer files, the route drawer, 4 locale files, 3 docs), well under 100.
- No screen adopts the pieces here (out of scope: #303, #413), so the examples are proved by component tests in `packages/ui`, citing the E numbers of the issue, which `docs/design/components.md` keeps on each piece, as #349 and #369 did for the design system. No business rule enters a living spec.
- The mockup is approved (`prototype` @ 9a92a12), so stop 6 is met; the UI section of the issue completes the states.
