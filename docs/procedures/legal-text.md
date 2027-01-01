# Procedure: a legal text

The legal texts of the product, at `/legal/<text>`, in every language. Who writes them and how they are versioned: [ADR-0027](../adr/0027-legal-and-data-protection.md). Their rules: [public site](../../modules/_core/docs/public-site/legal.md).

## Publishing or changing one

One folder for each text, with a markdown file for each language: `apps/marketing/src/content/legal/<text>/<language>.md`. The texts, in the order of their list, are `LEGAL_TEXTS` in `modules/_core/src/domain/public-site/legal-texts.ts`.

```md
---
title: "Términos de uso"
description: "Una o dos frases: qué dice el texto."
updated: 2027-01-15
version: "2027-01"
previous: ["2026-12"]
draft: true
---

<h2 id="service">El servicio</h2>
```

- `draft: true` keeps it out of production: it is seen in local and in staging. Without it in every language, the next production build publishes the text and links to it from the footers and, for terms and privacy, from the app.
- `version` is its year and month, and `previous` the ones before, the newest first.
- A section is `<h2 id="…">…</h2>`, never `##`. Its `id` is in English and the same in every language: it is the address people copy, so it does not change.
- The product's name is always `{{appName}}`.

The build fails if a text is missing in some language, or if its version, date, earlier versions or `draft` are not the same in all of them.

## Checking it

`pnpm dev`, and look at `/legal/<text>` in every language, light and dark, and on a phone.
