# Definition of Done

Un ticket está hecho cuando la ventana de observación de su Release sale limpia. Fuente: [ADR-0094](../adr/0094-product-prds-and-order.md), [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md).

Esa condición incluye:

- [ ] `pnpm check` verde.
- [ ] Verify sin hallazgos abiertos.
- [ ] Document hecho: la living spec cubre todo el comportamiento cambiado; ayuda y capturas si el cambio es visible; changelog solo desde el lanzamiento ([ADR-0086](../adr/0086-user-changelog.md)).
- [ ] Todos los ejemplos con su test (matriz "Verification" de CI).
- [ ] Momento 2: PR aprobada y mergeada con squash; con [varias PR](cycle.md#several-prs-per-ticket), todas, hasta la última. En el [modo sin clientes](cycle.md#no-customers-mode), en S y M fuera del nivel 1 la mergea la App sin esperar a la persona.
- [ ] Staging: smoke verde.
- [ ] Momento 3: lo marcado "Only verifiable in staging" probado y producción aprobada.
- [ ] Release: smoke de solo lectura y ventana de observación limpia (Sentry, métricas, SLOs).

Entonces el workflow de la ventana de observación cierra el issue; la sesión coder no lo cierra, y solo lanza `pnpm work close <n> --learning "<texto>"` (sin `--learning` si no hay aprendizaje) con el issue ya cerrado, para dejar el aprendizaje y poner al día `master`. Si la ventana no sale limpia, el issue sigue abierto: si la persona ve que es una falsa alarma (una señal sin leer, un error ajeno a la release), la da por limpia y lo cierra con `pnpm work close <n>`; si es un fallo real, no se cierra y se sigue [ADR-0039](../adr/0039-operations-and-incidents.md) ([deploy](../runbooks/deploy.md#release-observation-window), [work](../procedures/work.md)).

## Pre-launch mode

Hasta el lanzamiento ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), [cycle](cycle.md#pre-launch-mode)), un ticket está hecho cuando su deploy a staging y su smoke acaban en verde, toque un Worker o no: el job de staging lo cierra como completado (la sesión no lo cierra; `pnpm work close` solo deja el aprendizaje y pone al día `master`, con el issue ya cerrado). Valen las casillas hasta "Staging: smoke verde"; el momento 3 y la ventana de observación por ticket no aplican. La ventana corre tras cada deploy a producción por lotes, que la persona lanza a mano; un fallo ahí es un ticket de bug nuevo y el ticket cerrado no se reabre. A la salida del modo vuelve la definición de arriba.
