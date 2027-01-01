# Procedure: an entry of the changelog

An entry tells people a change they will notice, at `/docs/changelog` and in its RSS feed, in every language. When one is written and why: [ADR-0086](../adr/0086-user-changelog.md). Its rules: [public site](../../modules/_core/docs/public-site/changelog.md).

## Adding one

One folder for each entry, with a markdown file for each language: `apps/marketing/src/content/changelog/<date>-<slug>/<language>.md`. The date is the day it is published, and orders the page.

```md
---
title: "Mueve una unidad con todo lo que tiene"
description: "Una o dos frases: qué se puede hacer ahora en {{appName}}."
kind: improvement
---

<h3>Tu empresa</h3>

- Qué cambia, en palabras de quien lo usa. [Guía](/es/docs/structure/)
```

- `kind` is `launch` or `improvement`, the same in every language.
- `draft: true` keeps it out of production: it is seen in local and in staging. A change that ships switched off has it until it is switched on. With no published entry, production has no changelog and nothing links to it.
- A heading inside is `<h3>…</h3>`, never `###`: the build fails otherwise. Links go to the guide in the language of the file.
- The product's name is always `{{appName}}`.
- **The name of a published folder never changes**: it is the entry's address, and feed readers would show it again as new.

The build fails if an entry is missing in some language, or is a draft in only one.

## Checking it

`pnpm dev`, and look at `/docs/changelog` in every language, light and dark.
