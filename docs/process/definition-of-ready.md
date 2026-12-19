# Definition of Ready

Un ticket pasa de Backlog a Ready cuando cumple todo. Fuente: [ADR-0094](../adr/0094-product-prds-and-order.md), [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md).

- [ ] Capability, value y al menos un ejemplo (Gherkin, E1…).
- [ ] Slicing de su PRD aprobado, siempre: todo ticket tiene un PRD padre (un PRD no lo tiene; [ADR-0094](../adr/0094-product-prds-and-order.md)); el comentario «Refinement» dice su posición en él («3 de 8 en PRD #381») y ningún ticket depende de otro que va después. En los PRD permanentes, Mantenimiento (#384) y Diferido técnico (#390), que no tienen orden, el slicing es el propio PRD y el comentario dice «sin posición: PRD #384» en vez de un número.
- [ ] Dependencias ("blocked by" nativo de GitHub) resueltas o planificadas.
- [ ] Tamaño confirmado por la persona (label `size:S|M|L`); en el [modo sin clientes](cycle.md#no-customers-mode) lo fija el agente sin esperarla ([refinement](../procedures/refinement.md#the-size-in-the-no-customers-mode)); sin él no pasa a Ready y `pnpm work start` no arranca ([work](../procedures/work.md)).
- [ ] Dice si toca la UI (pantallas, componentes, textos visibles, estados): línea «Toca la UI» del comentario «Refinement». Si la toca, la sesión coder hace el diseño de UI con mockup y para hasta que la persona lo aprueba, en S también ([cycle](cycle.md#mandatory-stops)); si el issue ya nombra un mockup aprobado por la persona, la línea dice «mockup aprobado: <ruta en el `prototype`> @ <commit>» y la sesión no lo rehace ([design-ui](../procedures/design-ui.md#when)).
- [ ] El diseño, cerrado: si su UI necesita mockup ([design-ui](../procedures/design-ui.md#when)), el mockup y su texto están aprobados y citados con su commit antes de empezar (un texto o un ajuste visual pequeño va sin mockup, con capturas antes y después); la sesión coder no los rehace ni vuelve a preguntar lo aprobado (la persona, 2026-12-19; [cycle](cycle.md#steps)).
- [ ] Clasificado: milestone `MVP` o `Post-MVP`; si solo una parte es imprescindible, partido en dos issues enlazadas ([vision](../product/vision.md#mvp)).

Todos los tickets llevan además un label `area:` ([ADR-0094](../adr/0094-product-prds-and-order.md)). Es el momento 1 del [cycle](cycle.md).

Un ticket nuevo de un PRD ya troceado, o uno que cambió tras su slicing, pasa de Backlog a Ready con el [refinamiento](../procedures/refinement.md); los que nacen del troceo, en su slicing. No hay issues sueltas: sin PRD padre no pasa a Ready.
