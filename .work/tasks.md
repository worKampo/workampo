| ID  | Task                                                                  | Depends on | Touches                                                                                                                                                                                                                                                           | Size | Level    | Status |
| --- | --------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------- | ------ |
| T1  | Failing tests: drawer, closing rule, drawer in the URL and help keys  | —          | modules/_core/docs/companies.md, packages/ui/src/overlays/drawer.test.tsx, packages/ui/src/overlays/alert-dialog.closing.test.tsx, modules/_core/src/app/web/_shared/drawer/route-drawer.test.tsx, modules/_core/src/app/web/_shared/help/help-key.drawer.test.ts | M    | standard | todo   |
| T2  | AlertDialog: Esc and click outside call its cancel, never with fields | T1         | packages/ui/src/overlays/alert-dialog.tsx                                                                                                                                                                                                                         | S    | standard | todo   |
| T3  | Drawer component: modal and docked, head tools, discard guard         | T2         | packages/ui/src/overlays/drawer.tsx, packages/ui/src/overlays/drawer/, packages/ui/src/overlays/overlays.ts, packages/ui/src/styles/                                                                                                                              | M    | standard | todo   |
| T4  | Drawers declared in the route and their help keys in the check        | T1         | modules/_core/src/app/web/_shared/router/page-meta.ts, modules/_core/src/app/web/_shared/help/help-key.ts                                                                                                                                                         | S    | standard | todo   |
| T5  | RouteDrawer and useRouteDrawer: the drawer in the URL, its texts      | T3, T4     | modules/_core/src/app/web/_shared/drawer/, modules/_core/src/i18n/locales/                                                                                                                                                                                        | M    | standard | todo   |
| T6  | Docs: closing rule in patterns.md, Drawer and Dialog in components.md | T5         | docs/design/patterns.md, docs/design/components.md                                                                                                                                                                                                                | S    | max      | todo   |

Waves: 1 → T1 · 2 → T2 [P] T4 · 3 → T3 · 4 → T5 · 5 → T6

## Notes

- PR size estimate: about 20 reviewable files (the Touches above plus the help and title tests that may need a line), well under 100: one PR.
- T6 is the orchestrator's (docs), not an implementer's.
- The second line of E6 (the help going up from `<page>/item` to `<page>`) belongs to the help centre, PRD #15, which does not exist yet: recorded in the UI section of the issue.

## API agreed for tests and code

`packages/ui` (overlays family, exported from `overlays.ts`):

```ts
// TitleTools is the type of packages/ui/src/layout/title/title-tools-context.ts (#359).
Drawer(props: {
  open: boolean
  title: string
  meta?: ReactNode            // the line under the title
  mode?: 'modal' | 'docked'   // default 'modal'
  onClose: () => void         // called once closing is decided (no changes, or «Descartar»)
  dirty?: boolean             // unsaved changes: closing asks «¿Descartar los cambios?» first
  labels: { close: string; discard: { title: string; description: string; keep: string; confirm: string } }
  tools?: TitleTools          // help «?» and copy link by the title, as a page's
  footer?: ReactNode          // an element with data-drawer-close in it closes through the guard
  children: ReactNode
})

AlertDialog(props: {
  open: boolean; title: string; description: string; actions: ReactNode   // as today
  onCancel?: () => void       // Esc calls it; a click outside calls it unless the dialog holds a field
  children?: ReactNode        // body under the description (fields: a reason, DELETE)
})
```

`modules/_core`:

```ts
// router/page-meta.ts
type DrawerMeta = { param: string; help?: string | false; link?: false }
PageMeta.drawers?: readonly DrawerMeta[]

// help/help-key.ts
drawerHelpKeyOf(route, drawer: DrawerMeta, search?, options?): HelpTarget | null
// the page's key (with its tab) + '/' + param; help: 'key' or 'key#section' replaces it,
// help: '#section' is the page's key with that section; help: false or the page's help: false → null.
// appHelpKeys(routeTree) also lists every declared drawer's key (each tab expanded).

// drawer/route-drawer.tsx
useRouteDrawer(param: string): { value: string | undefined; open: (value: string | number) => void; close: () => void }
// open pushes a history entry with ?<param>=<value>; close removes the param (back closes it too).
RouteDrawer(props: { param: string; title: string; meta?: ReactNode; dirty?: boolean; footer?: ReactNode; children: ReactNode })
// open while ?<param> is in the URL; its «?» only for a declared drawer and with the help published
// (route context helpPublished ?? HELP_PUBLISHED); its copy link unless declared link: false.
// Texts from common.json: drawer.close, drawer.help, drawer.help_new_tab, drawer.discard.{title,text,keep,confirm}.
```
