# Procedure: a guide of the help

A guide explains one screen of the app, at `/docs/<key>`, in every language. The «?» of the screen opens it. Why: [ADR-0025](../adr/0025-user-help-with-starlight.md), [ADR-0028](../adr/0028-images-in-documentation.md). Its rules: [the help](../../modules/_core/docs/public-site/help.md).

## When

- **A new guide is published when its PRD ends**, with the screens already made: the product session writes the draft in Spanish and, in the stop after the PRD, a small ticket publishes it in every language with its captures. It is not done in the ticket that makes the screen.
- **A change in a screen whose guide is published updates the guide in the same PR**: its text in every language, its `updated` date and its captures.

## Adding one

1. **The key**: the one the screen's «?» already asks for, which is the end of its address (`/c/<slug>/structure` → `structure`; `pnpm help:report` lists the ones with no guide). A key with no guide goes up to the nearest one: `structure/unit` opens `structure`. A test fails for a guide that no screen asks for, except the one to join with an invitation, whose page has no «?».
2. **The text**: one markdown file for each language, `apps/marketing/src/content/docs/<language>/<key>.md`:

   ```md
   ---
   title: "Unidades: la estructura de tu empresa"
   description: "Cómo crear, mover y desactivar las unidades de tu empresa en {{appName}}."
   updated: 2026-12-29
   short:
     deactivate: "Desactivar o reactivar"
   ---

   > A quote is shown as a note.

   <h2 id="new">Crear una unidad</h2>
   ```

   - The product's name is always `{{appName}}`, also in the title and the description: a test fails if it is written by hand.
   - A section is `<h2 id="…">`, never `##`: its id is the same in every language, so a link to it is too. `short` gives a section a shorter name in «In this guide».
   - Buttons and screens are named as the app names them in that language, in bold ([content](../design/content.md)).
3. **The list**: its key and its topic in `HELP_GUIDES` ([help-guides.ts](../../modules/_core/src/domain/public-site/help-guides/help-guides.ts)), in the order they are read. The home, the index, «previous» and «next», the sitemap and the Worker read it. The build fails if a guide of the list has no file in some language, or a file is not in the list.
4. **The captures**: add its scene to [screenshots.scenes.mjs](../../scripts/docs/screenshots/screenshots.scenes.mjs), with invented data in each language and no real person. Then, with the agent's server up:

   ```sh
   pnpm dev --agent
   pnpm docs:screenshots <key>
   ```

   It leaves `<key>-light.png` and `<key>-dark.png` beside each text, 500 KB each at most. Put both in the guide, one after the other and with the same `alt`: the page shows the one of the theme.

   ```md
   ![Estructura con dos sedes](./structure-light.png)
   ![Estructura con dos sedes](./structure-dark.png)
   ```

## Checking it

Look at the guide in every language, at desktop and phone, light and dark, and press the «?» of its screen. Follow its steps in the app: every button must be called that and be there.
