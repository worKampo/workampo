# Procedure: verification package

Check locally, before the person, that the change does what was asked, and prepare the verification package for moment 2. The orchestrator runs it; walking the app in a browser, which loads a lot of context, may go to a subagent ([ADR-0093](../adr/0093-agents-and-harness.md)).

## When

- Verify (step 6), all sizes; a reduced package in S.
- Release (step 10) observation window: skip until deployments exist.
- [Comparison with the prototype](#comparison-with-the-prototype): only a ticket that touches the UI and whose issue names an approved mockup in the `prototype`.

## Reads

The approved examples, the issue, the diff, the [reviewer](../agents/reviewer.md)'s findings, `.work/tasks.md` and "Decisions made".

## Produces

In the issue's "Work log":

- `pnpm check` and the ticket's acceptance scenarios by `@id`, none when it adds or edits no example ([testing](testing.md#acceptance-scenarios)); the whole e2e suite runs in the PR's CI, not here.
- Each example walked locally (`wrangler dev` in the app folder) → ok or finding, classified as in [loops](../process/cycle.md#loops).
- The verification package of [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md): how to start it, test list with seed accounts, what was checked automatically, decisions made, what was not checked and what is "Only verifiable in staging", and 2 to 5 places of code worth looking at with the reason.
- In S: test list, what was checked and what was not.
- When the ticket has a mockup, the section «Diferencias con el prototype» ([below](#comparison-with-the-prototype)).

## Comparison with the prototype

The person should not be the first to see that the app does not look like the approved mockup (the person, 2026-12-07, ticket 323, from ticket 313). Before moment 2, the session opens the `prototype` and the app side by side in the built-in browser and compares them.

- **When**: the ticket touches the UI and its issue names an approved mockup, with its path in the `prototype` and its commit; the comparison opens that commit, not the prototype as it is now. A ticket that does not touch the UI, or has no mockup there, does not open the `prototype` and its package has no section.
- **How to open them**: the `prototype` with the `prototype` configuration of `.claude/launch.json` (port 8770); the app with `pnpm work run --keep-data` (port 8787 in `ticket`, 8788 in `ticket2`) and the `app` configuration of `.claude/launch.json` (`ticket2` in `ticket2`), which joins the running app. Each in its own tab, with `resize_window` for each size.
- **The screenshots, with a command** (note 618: the tooltips of N#587 and the Estructura drawn as a table in T#73 reached staging because the comparison read the code and nobody looked at the app): for each screen and state, `pnpm work screens <n> --name <screen>-<state> --path <the screen's path in the app> --mockup <the prototype page's URL>` takes the app and the mockup at desktop, tablet and mobile, in light and dark, with Playwright, into the folder's git-ignored `.work/screens-<n>/`, where the person sees them too. A command, never one app's browser, so any agent or tool follows the flow (the contract of T#621). It uses the folder's app when it is already running on the folder's port; otherwise it starts it as `pnpm work run` does, with `--fresh-data` or `--keep-data`, and stops it at the end. It signs in to the app through its own `/login` with the local fake identity provider (code `424242`) as a seeded user, `linked@example.com` unless `--email` says another, never WorkOS; it takes the mockup's file for each size and fixes its theme with `?theme=`; and it refuses a screenshot of the app that shows the sign-in page instead of the screen. With no mockup, `--mockup` is left out and only the app is taken. The session looks at every pair before the `ui` pass.
- **What to compare**: each screen and state of the ticket, at desktop, tablet and mobile, in light and dark.
- **Variant per size**: the `prototype` pages have one file per size (`*.tablet.dc.html` and the others). Open the variant of the size being compared; a page that looks not responsive has a variant, so tablet is never skipped for that reason. If the mockup is a single adaptive HTML with no file per size, that same file is compared at each size.
- **Language and data**: the `prototype` is in Spanish with several companies in its sample data. Set the app to Spanish and create in the local database data like the mockup's, so the language and the sample data do not show up as differences.
- **Order**: the comparison is finished before the `ui` pass of the [reviewer](../agents/reviewer.md) is launched, which receives its screenshots.
- **What it fixes**: what is not intended, as a finding in the [loops](../process/cycle.md#loops) (a new task, Implement, Verify).
- **What it does not fix**: a difference that is a decision, or the design's own choice, is not changed alone; it stays listed. What is expected by design is named, not corrected. An example: the app sets controls to 44 px by touch pointer (`pointer-coarse`), not by width, so with a mouse at 768 px they stay at 36 px.
- **What the browser cannot show**: the new-version notice (it needs a deploy and 30 minutes) and the shell gaps that other PRDs fill. They go to «what was not checked».

### Section «Diferencias con el prototype»

In the package, in Spanish, with:

- The screenshots of each pair (the `prototype` and the app), by screen, size and theme. `pnpm work screens <n>` leaves them in the folder's git-ignored `.work/screens-<n>/`, a file per image named `<screen>-<state>-<size>-<theme>-prototype.png` and `…-app.png`: outside the commits and the issue; a ticket folder that changes ticket removes them. The package names the full path, so the person opens them at moment 2. They show only test data (the sample data of the `prototype` and what was created in the local database for the comparison), never production data or real customer data.
- What was fixed, with its commit.
- What remains different, each with its screenshot and its reason (decision to debate, or expected by design), for the person to decide at the end, in moment 2. The ones the person decides to change become a task or an issue as the [loops](../process/cycle.md#loops) say.

## Never

- Use production data or keys, or real customer data in the package.
