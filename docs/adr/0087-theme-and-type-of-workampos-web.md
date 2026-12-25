---
status: accepted
date: 2026-12-25
related: [105, 25, 26, 27]
---

# ADR-0087: Theme and type of worKampo's web

## Context

ADR-0105 sets IBM Plex Sans everywhere (point 1), keeps marketing pages light only (point 6) and asks for the primary button in ink on them (point 7). The design the person approved on 2026-12-24 changes the three for the landing, and the theme for the help, the changelog and the legal pages.

The person approved this text on 2026-12-24 («Sí, aplícalo todo», [ticket 435](https://github.com/worKampo/workampo/issues/435)). Point 4 was changed with the person's approval of 2026-12-25 («Sí, como el prototipo», [note 679](https://github.com/worKampo/workampo/issues/679)).

## Decision

1. **The landing has a look of its own and is always dark**, whatever the visitor's theme. Field green and the ear tag's yellow; the yellow only on the ear tag and the main button. The logo's orange only in small round pieces and under a link on hover, never as text at body size. Archivo for headings and Source Sans 3 for body. Only the captures of the app inside it are light or dark, as the visitor's system.
2. **Help, changelog and legal use the app's look**, light or dark, with IBM Plex Sans. They follow the theme active in that browser: the one chosen in the app, else the system's. They have no theme switch, and the theme is applied before first paint. Most people reach them from the app, so leaving it must not feel like another site.
3. **Both share only the frame**: logo, links, languages, edges, content width and the orange dot of the title. The landing's styles live with the landing and are not tokens of `packages/ui`; the other pages use the app's tokens as they are.
4. **Motion on the landing is CSS**, except the swing of the ear tags and the blink of the cursor, which a small script starts once, when their section comes into view; they run by time, not with the scroll. Nothing moves with reduced motion. All the content can be read without the movement and without the script.
5. **A change of colours, type or images is a design change and needs no new ADR**, provided it keeps AA contrast and uses self-hosted fonts with an open licence. Which pages have a look of their own is what this ADR decides.
6. **A company's public page stays as it is**: points 6 and 7 of ADR-0105 still apply there. Letting a company choose a theme for it is for PRD #12, after the MVP.

## Consequences

- Good: the app's tokens do not change, and no catalog of themes is built before a second page needs it.
- Good: one look for the landing means one contrast check; only the captures of the app exist twice.
- Bad: a visitor in light mode goes from a dark landing to a light help. The shared frame softens it.
- The fonts are served from our own domain, with no Google Fonts request.
- Starlight uses the app's tokens and loses its own theme switch.
- ADR-0105 becomes "partly replaced by ADR-0087" in the index, with a dated Update naming points 1, 6 and 7.
