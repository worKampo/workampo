PRD #381 · Ticket #447 · Branch: feature/447-cambiar-de-empresa-desde-un-desplegable

## Seams and sharing

- **No new provider.** D1 only, through the existing repos: `memberRepo` (global) and a new read in `assignmentRepo` (shard), both behind `shardClient`.
- **Pure rule to `modules/_core/src/domain`**: the strongest role of a member on a unit (`owner` > `admin` > `member` > `viewer`), today a local `ROLES_BY_STRENGTH` in `read-context.logic.ts`. It moves to `modules/_core/src/domain/companies/roles/strongest-role.ts` (pure, unit-tested) and both `read-context` and `list-my-companies` use it, so the menu's role and the list's role cannot drift. Level 1 path (`domain/companies/**`), already within L.
- **Texts** go to the core module's `src/i18n/locales/{es,en,ca,_context}/companies.json`: the switcher's label, search placeholder, empty search, load error and retry, «<rol> en <empresa>», «<rol> · /c/<slug>» and «Crear otra empresa». `company_picker.create` is replaced.
- **`modules/_core/src/app/use-cases`**: `useMyCompanies` and `useCompanyPicker` stay; the picker hook's sorted list is reused by the switcher (moved or re-exported from `app/use-cases/companies/selection/`), with the `role` the API now gives. A pure `matchesCompany(name, query)` (case- and accent-insensitive, `Intl.Collator` base sensitivity or NFD fold) next to it.
- **`packages/ui`**: a new `CompanySwitcher` family under `packages/ui/src/layout/app-shell/company-switcher/` that knows nothing of the API: it takes the rows (`{ key, name, role?, avatar, href or link element, current }`), the labels, the loading and error states. Desktop and rail use the Radix `Menu` (`MenuScope` side bottom in the sidebar, side right on the rail); the side menu uses an inline disclosure. `CompanyLink` becomes its trigger. `MenuHeader` gets an optional third line (`tertiary`).
- **The app** (`modules/_core/src/app/web/companies/workspace/company-shell/`): wires `useMyCompanies` into the switcher with router links (`createLink`), `inAppPath` for companies on another origin, and passes `roleIn` to `AccountMenu`.

## Data model

No table, column or index changes. Reads only:

- Global: `core_members` ⋈ `core_companies` with `activeMembership(userId)` unchanged; the select adds `companies.id` (tenant id), `companies.shardId` and `members.id` (member id) for the server's own use.
- Shard: `core_assignments` rows with `tenantId IN (…)`, `memberId IN (…)` and `unitId = tenantId` (the root unit's id is the company's id). The unique index `uq_core_assignments__tenant_id_member_id_role_key_unit_id` serves it; a pair that matches across companies (a member id of one tenant with another tenant) cannot exist, since member ids are unique and belong to one tenant, and the result is still mapped back by `(tenantId, memberId)`.

## API contracts

`GET /api/companies` (session required, unchanged query `page`, `pageSize`): each item gains `role: 'owner' | 'admin' | 'member' | 'viewer' | null` (`null` for a company whose shard part is not complete, #161). Additive: the web is the only client and ships in the same deploy; the client-version check (`packages/protocol`) does not need a bump for an added field. Items never expose `tenantId`, `memberId` or `shardId`. Errors and permissions unchanged.

## Migrations

None.

## Flags

None. The switcher replaces the link in the same PR.

## Analytics events

None.

## Risks

- **Isolation**: the list must keep `activeMembership` as is (shared with `requireMember`). The role read adds only rows of the caller's own member ids, gathered from that filtered list. Integration tests with two people, a suspended membership and two shards (a second `shards` row pointing at the same binding).
- **D1 bound-parameter limit (100 per query)**: two parameters per company, so chunk the companies (at most 45 per query), one query per shard per chunk, run with `Promise.all`. The page is at most 100 companies, so at most a few queries.
- **Latency**: one more round trip per shard on `/api/companies`, which the login redirect and the picker already call. Acceptable; the switcher reuses the cached query.
- **Search inside a Radix menu**: Radix typeahead takes letter keys. The search input stops propagation of its keys except ArrowDown/Escape/Tab; tests cover typing letters, ArrowDown into the rows and Escape.
- **Focus on open**: Radix focuses the first item; the switcher moves focus to the current company (or the search box) on open.
- **Web bundle budget** (`scripts/build/web-size-budget.mjs`): the switcher adds code to the signed-in shell; measure in Build and raise the budget only with the number.
