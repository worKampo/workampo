---
status: superseded by ADR-0097
date: 2026-12-10
related: [19, 27, 33, 50, 53, 56, 72, 73, 75, 76, 78, 79, 84]
---

# ADR-0089: The seams of a business module over the core

## Context

[ADR-0079](0079-modules.md) puts each line of work in a module and leaves "the registry of modules and the mounting" for the first module. Reviewing the MVP end to end (2026-12-08), the person decided to fix the seams now, so that a business feature arrives with minimal changes in the common area (company, settings, people, access) and each module knows from the start where its routes, permissions, texts, settings, events and data go. Building them waits for the first module.

Today only the menu is open to modules (`MenuSection`, ticket 227). The rest is missing or implicit, and one point clashes: [ADR-0072](../0072-organization-units-and-scoped-roles.md) (point 4) keeps the permissions of the system roles in `role_permissions` rows of the core, written by migrations, while ADR-0079 (point 4.1) says a module writes only its own tables. A module cannot add a migration that writes a core table.

## Decision

Decided by the person (2026-12-08, ticket 330). It adds to ADR-0079 and ADR-0072 and changes three small points: where a module declares its Drizzle schema (ADR-0079, point 5.4: the `server/` entry, not `module.ts`, so the manifest stays plain data), who grants a module's actions (ADR-0072, point 4, point 9 here) and the form of an audit event name (ADR-0053, point 0 of its History rule, point 5 here).

### 0. How a module declares itself

1. **`modules/<id>/module.ts` is the module's manifest and is plain data.** The API, the web and the tests all read it, so it imports nothing but its own `#domain` (pure code that runs everywhere), never `server/` or `app/`. It holds the module's id, `requires` (ADR-0079, point 4.4) and one declaration per seam below.
2. **What is code, not data, is a named export of the layer's public entry** and the app mounts it: a route tree, the menu items, a Settings section, a Home card, the Drizzle schema. `module.ts` says that it exists (its key, its permission, its text key); the entry has the component or the handler.
3. **One registry per app** reads the manifests of the modules that are installed and, for each company, the ones that are on. It fails at startup, and in its test, on: a repeated id, an id that is not lowercase letters and digits (the hyphen is the separator of namespaces, so no id contains one), an id that clashes with a first segment of the core (ADR-0079, point 1.2), a key without the module's prefix (permissions, events, notification types, unit kinds, namespaces, tables), a reference to an undeclared module, and a repeated namespace, and a cycle in `requires` or in the tables (point 7).
4. **A module that is off for a company hides every seam below** (routes, pages, menu, Settings section, Home card, permissions, notifications, texts) and deletes nothing: its tables stay, as ADR-0079 (point 5.2) says. What was already recorded is not a feature to hide: the audit history keeps showing the module's events with its texts, whose namespaces stay loadable (point 5). Its data is still erased and exported with the company's (point 7).
5. **A module never writes a table of the core and the core never reads one of a module** (ADR-0079, points 4.1 to 4.3). Each seam below is the one channel for the thing it names: a declaration the core applies, or a function the core exposes.

### 1. API routes

- **The module declares:** a typed Hono sub-app in its `server/` entry, with its routes and the contract of [ADR-0078](../0078-api-urls-contracts-and-behaviour.md), typed for RPC ([ADR-0019](../0019-typed-contract-with-hono-rpc.md)).
- **The core:** mounts it at `/api/t/{slug}/<id>/…`, after the company is resolved, `requireMember` and `requireModule` (404 when the module is off for that company, ADR-0079, point 6.2). The segment is the module's id; the module does not choose it. The client of the module (`app/use-cases/`) is typed from its own sub-app.

### 2. Pages under `/c/$slug`

- **The module declares:** a route tree in its `app/web/` entry, rooted at its id, and its menu section (the seam that already exists).
- **The core:** mounts the tree at `/c/$slug/<id>/…`, as one lazy chunk per module, so a module's code is not in the entry bundle ([ADR-0073](../0073-frontend-stack-and-rate-limiting.md)). A page of a module that is off is not found. The shell shows only the menu sections of the modules that are on, in registry order, the core first.

### 3. Texts (namespaces)

- **The module declares:** the list of its namespaces in `module.ts`, each named `<id>-<namespace>` (ADR-0079, table of prefixes), and one file per language and namespace under its `src/i18n/locales/`. The registry fails on two modules declaring the same full name. It exports its own `loadNamespace`, because a bundler needs the path of the files to be static inside the module.
- **The core:** the engine of `packages/i18n` routes a namespace to the loader of the module whose prefix it carries and loads it when a screen needs it ([ADR-0073](../0073-frontend-stack-and-rate-limiting.md), point 4). A test checks that every declared namespace exists in every language.

### 4. Settings per company

- **The module declares:** a section in `module.ts` (its key, its text key, the permission to see it and to change it) and exports its form from the `app/web/` entry. Its values live in its own table, `<id>_settings`, one row per company in the shard, with a `version` column ([ADR-0053](../0053-code-conventions.md), concurrency) and defaults declared in its `domain/`: no row means the defaults.
- **The core:** shows the section inside Empresa › Settings, at `/c/$slug/settings/<id>`, only when the module is on and the member holds the permission. The core stores nothing of a module's settings. A feature flag of the company is not a setting: it lives in the core (ADR-0079, point 1.3).

### 5. Audit events

- **The module declares:** the event names it can write, in `module.ts`, as `<module>.<resource>.<event>` (`core.members.role_changed`, ADR-0053's `companies.member_role_changed` becomes this form before it is built), each with its target type and a text key.
- **The core:** owns the generic, append-only table of ticket 75 in the shard, and exposes a function that returns the statement of an event; the module adds it to the same `batch()` as its change, as ADR-0072 (point 10) requires, so it never writes the core's table itself. An event with no declaration or with another module's prefix is refused, by type and by a check. The history of a company reads the table and shows each event with the text of its module, also when the module is now off (point 0.4). Each database records its own changes (ADR-0053), so each event is declared with the database of the change it records: the membership events (joining, suspending, leaving) go to `DB_GLOBAL`, the events of roles, assignments and units (`core.members.role_changed` among them, since a role is assigned in the shard, ADR-0072) go to the shard, and every event of a module goes to the shard, because a module's data lives there (ADR-0079, point 5.1). The module adds an event to the `batch()` of its own database only. A company's history joins both by `tenant_id` (ADR-0072, point 10). The staff audit stays in `DB_GLOBAL` (ADR-0050).

### 6. Notification types

- **The module declares:** each type it can raise, as `<module>.<type>`, with its text key, the channels it allows (panel, email), the default of each channel and whether a member can turn it off.
- **The core:** stores the member's preferences per company and the panel notifications (ADR-0053), delivers by the allowed channels, with email as async work ([ADR-0056](../0056-async-work.md)), and exposes the function to raise one: type, member and payload. The preferences screen groups the types by module and lists only the modules that are on. The module stores no notification.

### 7. Company deletion and export

- **The module declares:** its tables (the Drizzle schema in its `server/` entry, as ADR-0079 point 5.4 says), and the prefixes of its keys in R2 and KV. Every table carries `tenant_id`. A table that must not go out whole in an export lists its excluded columns.
- **The core:** walks the graph of the tables in the order of ADR-0079 (point 5.4): the core, each base module, each module, parent before child to create, copy or export, and the reverse to delete, in batches ([ADR-0056](../0056-async-work.md)), and purges R2 and KV by prefix ([ADR-0027](../0027-legal-and-data-protection.md)). A module runs no deletion of its own. The check of ADR-0079 fails on a cycle, on a prefixed table that is not declared and on a reference to a module that is not declared. A module that is off is walked too.

### 8. Unit kinds and their attributes

- **The module declares:** the kinds of unit it uses, as `<id>.<kind>`, each with its text key, the kinds it can sit under and the validator of its `attributes`, a pure function in its `domain/` ([ADR-0072](../0072-organization-units-and-scoped-roles.md), point 2). A kind without a dot is the core's, so the kinds that exist today do not change.
- **The core:** validates `attributes` with the validator of the kind when a unit is created or edited, and offers only the kinds of the modules that are on. A unit whose module is turned off stays in the tree, with its name and no editable attributes, because the tree is the company's (branches and roles go through it). A module that needs to query an attribute keeps it in its own table keyed by `unit_id`, not in a generated column of the core's table.

### 9. Permissions

- **The module declares:** its actions in `module.ts`, as `<module>.<resource>.<action>`, each with its scope (company or unit, ADR-0072 point 3) and the **system roles that hold it** (`admin`, `member`, `viewer`; `owner` has all by rule). The key is immutable, as in ADR-0072.
- **The core:** builds the permissions of the system roles it keeps in memory from two sources: its own `role_permissions` rows, written by its migrations and holding only `core.*` actions, and the grants that the manifests declare. A module's action therefore reaches the roles with the code that declares it, with no migration and no row written by the module. A company's own roles (after the MVP) may hold any action of a module that is on; an action that no longer exists is ignored. The actions of a module that is off do not count (ADR-0079, point 4.7).
- **The test of ADR-0072 (point 4) widens:** every action of every manifest is allowed by at least one system role; a manifest grants only its own actions and only to system roles; no row of `role_permissions` in `DB_GLOBAL`, the system roles' table, carries another prefix than `core.`. The rows of a company's own roles in its shard may hold the actions of any module.

### 10. The card on Home

- **The module declares:** one entry card in `module.ts` (its text key, the permission that shows it, its order) and exports its component from the `app/web/` entry: a title, a line of text, a link to its first page and, if it helps, a small summary read from the module's own API.
- **The core:** shows on the company's Home (`/c/$slug`) the cards of the modules that are on and that the member may see, after the core's own, and loads each as a lazy piece. The Home never reads a module's tables. The design of the card is done, with its mockup and the person's approval, by the ticket that builds it ([ADR-0084](0084-ui-design-approval-in-every-ticket.md)).

### 11. What else a module brings: its tests

A module's E2E go with it, as [ADR-0076](../0076-test-placement-after-the-reorganisation.md) decided (Updates, 2026-12-09; the person, 2026-12-10): the acceptance scenarios in `modules/<id>/e2e/acceptance/<app>/` and its other E2E in `modules/<id>/e2e/<app>/`. The apps keep the runners and the isolation suite, which covers the routes of every module.

### 12. What is built when

1. **In the MVP, only what it already needs**, built as this ADR says so the first module does not redo it:
   - the generic audit of ticket 75, with event names in the form of point 5 and the core's own declared in the core's manifest;
   - the table graph of the core for company deletion and copy (PRD 16), walked by the order of point 7, ready to take the tables of a module.
2. **With the first module**: the registry and its checks (point 0), the mounting of routes and pages (points 1 and 2), the loaders of namespaces (3), the sections of Settings (4), the registry of notification types (6), the declared kinds of unit (8), the grants of permissions from manifests (9) and the Home card (10), each in its own ticket, designed with the UI approval where it has one.
3. **Not decided here**: the label `module:<id>` and the private repository (ADR-0079, point 6.2), and the menu according to the modules that are on (ticket 334, after the MVP), which rests on this ADR.

## Consequences

- A module is added without touching the core's code or tables: it declares and exports, and the core applies. The cost is a registry with checks and one file, `module.ts`, that every layer reads.
- Permissions of a module ship with its code, in one deploy, and no migration of the core has to know them. ADR-0072's "a new action ships with the migration that grants it" stays true for the core's actions only.
- Event names, permission keys and unit kinds of a module all start with its id, so each can be found and removed by prefix.
- Tickets 75 and PRD 16 build their part with the names and the order of this ADR; if they find a reason to differ, it is a stop and an Update here.
- Each seam is decided as a rule, not as code: the exact shape of `module.ts` and of the entries is the first module's ticket to write, within these rules.
