---
status: accepted
date: 2026-11-10
---

# ADR-0025: User help with Starlight

## Context

Users need a help guide that is cheap to run and stays in step with the product. It must not add a project, a deployment or a cost ([ADR-0012](0012-workers-static-assets-no-pages.md)).

## Decision

- **Decision**: Starlight (Astro docs) as an integration inside `apps/marketing`, served at `/docs` (`en`) and `/es/docs` (`es`) with Starlight's multi-language support ([ADR-0047](0047-i18n-from-the-start.md)). Markdown in `apps/marketing/src/content/docs/`; `en` first, `es` when translated. **Superseded on this point** by [ADR-0047](0047-i18n-from-the-start.md): public content, help included, is multi-language from day one.
- Static HTML in the same Worker ([ADR-0012](0012-workers-static-assets-no-pages.md)): no extra project, deployment or cost. Search with Pagefind.
- **Rule**: a visible change updates the guide in the same PR (Document step). The orchestrator decides with the rules of [ADR-0020](archive/0020-ticket-lifecycle.md); the person can correct it at moment 2.
- The SPA links to `/docs/...` from every screen.

## Consequences

- **Ruled out**: Outline, GitBook/Mintlify, Crisp's knowledge base.
- **Review if** the help starts to be written by staff who do not use Git (a CMS over the same markdown files).

## Updates

- 2026-12-25 ([ticket 438](https://github.com/worKampo/workampo/issues/438)): the help's addresses. `/docs` answers in the person's language ([ADR-0047](0047-i18n-from-the-start.md#updates)) and each language has its fixed one: `/es/docs/`, `/en/docs/`, `/ca/docs/`; the backoffice's is `/docs/bo`, one page. Until the guides exist, the Worker redirects every key of the app to `/docs` and every key of the backoffice to `/docs/bo`, two constants: nothing of the address asked decides where to. The frame is ours (`apps/marketing/src/site/`), put in place of Starlight's through its `components`, since the CSP allows no inline script and Starlight's theme script is one; no search until the guides exist.
