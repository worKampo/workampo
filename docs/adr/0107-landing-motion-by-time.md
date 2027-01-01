---
status: accepted
date: 2026-12-25
related: [87]
---

# ADR-0107: Two movements of the landing run by time

## Context

Point 4 of ADR-0087 says the motion on the landing is CSS only. With CSS alone, the swing of the ear tags and the blink of the cursor were tied to the scroll: the tag jumped with each turn of the wheel and stayed tilted if the visitor stopped. In the approved prototype both run by time, once, when their section comes into view.

The person approved this change on 2026-12-25 («Sí, como el prototipo», [note 679](https://github.com/worKampo/workampo/issues/679)).

## Decision

1. **The swing of the ear tags and the blink of the cursor run by time, once, when their section shows 55 %.** A small script marks the section as seen; what moves and how is still CSS. It goes in the script the landing already loads, with no library and with the same content security policy.
2. **The rest of point 4 of ADR-0087 stands**: every other movement is CSS only, nothing moves with reduced motion, and all the content can be read without the movement and without the script.

## Consequences

- Good: both movements look as the prototype does, and end at rest wherever the visitor stops.
- Bad: without the script these two do not move.

## Updates

- 2026-12-30 (the person, asked «¿Permites que un script mueva las letras del título y la pantalla del historial de la landing?»: «Sí, permítelo», [ticket 794](https://github.com/worKampo/workampo/issues/794)): two more movements may use the landing's script. **The loose letters of the title** scatter again and fall back into line when a mouse goes over them, once each time it enters: the script moves them. **The screen of the history** rises with the scroll in CSS, and the script only marks which way the page goes, so that it hides earlier going back up. Nothing moves with reduced motion, and without the script all the content can be read.
