# Definition of Ready

Un ticket pasa de Backlog a Ready cuando cumple todo. Fuente: [ADR-0034](../adr/0034-prds-slicing-and-ticket-format.md), [ADR-0052](../adr/0052-living-specs-only-and-flow-by-size.md).

- [ ] Capability, value y al menos un ejemplo (Gherkin, E1…).
- [ ] Slicing de su PRD aprobado (si tiene PRD).
- [ ] Dependencias ("blocked by" nativo de GitHub) resueltas o planificadas.
- [ ] Tamaño confirmado por la persona (label `size:S|M|L`); sin él no pasa a Ready y `pnpm work start` no arranca ([work](../procedures/work.md)).
- [ ] Dice si toca la UI (pantallas, componentes, textos visibles, estados): línea «Toca la UI» del comentario «Refinement». Si la toca, la sesión del ticket hace el diseño de UI con mockup y para hasta que la persona lo aprueba, en S también ([cycle](cycle.md#mandatory-stops)); si el issue ya nombra un mockup aprobado por la persona, la línea dice «mockup aprobado: <ruta en el `prototype`>» y la sesión no lo rehace ([design-ui](../procedures/design-ui.md#when)).
- [ ] Clasificado: milestone `MVP` o `Post-MVP`; si solo una parte es imprescindible, partido en dos issues enlazadas ([vision](../product/vision.md#mvp)).

Todos los tickets llevan además un label `area:` ([ADR-0034](../adr/0034-prds-slicing-and-ticket-format.md)). Es el momento 1 del [cycle](cycle.md).

Una issue suelta pasa de Backlog a Ready con el [refinamiento](../procedures/refinement.md); los tickets de un PRD, en su slicing.
