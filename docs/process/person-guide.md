# Person guide

Qué abre y qué hace la persona en cada etapa. Los tres momentos: [cycle](cycle.md). Tablero: [ADR-0094](../adr/0094-product-prds-and-order.md).

## Two fixed tabs

1. El tablero: <https://github.com/orgs/worKampo/projects/1>, con la vista guardada "Me toca" filtrada por "Espera a: Persona".
2. <https://github.com/notifications> (y GitHub Mobile con la cuenta del proyecto).

## By stage

| Columna | Qué hace la persona |
|---|---|
| Backlog → Ready | Momento 1, en el issue del PRD o del ticket: aprueba el PRD, el slicing y los ejemplos; confirma el `size:` (en el [modo sin clientes](cycle.md#no-customers-mode) lo fija el agente, y la persona solo lo cambia si no está de acuerdo) |
| Define / Build | Nada, salvo una parada obligatoria ([cycle](cycle.md#mandatory-stops)) |
| Review | Momento 2: comprobación local con `pnpm work verify <n>` ([work](../procedures/work.md#verify)) → abre la PR con el comando que imprime `pnpm work pr` y marca la casilla «Trigger review» del comentario de CodeRabbit (si no la hay, porque su límite está activo, comenta `@coderabbitai review` en la PR cuando pase; en el modo sin clientes, con el token de la cuenta de máquina, la PR se abre sola y esa cuenta pide la revisión) → en la PR: Conversation (comentarios de CodeRabbit) → Checks → Files changed → con el CI en verde, «Squash and merge › Bypass requirements» ([branching](branching.md)) |
| Staging | Lee el comentario "Staging verification" y prueba en staging los casos marcados "Only verifiable in staging" antes de aprobar producción |
| Release | Momento 3: "Review deployments" en el run del workflow de deploy y aprueba `prod` |
| Done | Se cierra solo tras una ventana de observación limpia de 24 horas. Si no sale limpia, sigue abierto: la persona lo cierra con `pnpm work close <n>` solo si es una falsa alarma; un fallo real sigue [ADR-0039](../adr/0039-operations-and-incidents.md) ([deploy](../runbooks/deploy.md#release-observation-window)) |

En [modo prelanzamiento](cycle.md#pre-launch-mode) (hasta el lanzamiento, [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)) cambian tres filas: en Staging, probar es opcional y cuando la persona quiera; Release no es por ticket: la persona lanza producción por lotes (Actions › Deploy › «Run workflow» sobre `master`, y aprueba `prod`; [runbook de deploy](../runbooks/deploy.md)), al menos al cerrar cada PRD y siempre antes del lanzamiento; y Done llega con el deploy a staging en verde, que cierra el ticket. Un fallo en la ventana de observación de un lote es un ticket de bug nuevo.

Las PR las abre la persona (ticket 130) y GitHub no deja aprobar la propia: se mergean con «Bypass requirements», que salta la regla de PR (aprobación incluida); sin el CI en verde no se puede mergear (ticket 230).

En el [modo sin clientes](cycle.md#no-customers-mode) (hasta el piloto, [ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)) cambia la fila Review: la persona sigue abriendo la PR (CodeRabbit se salta la de un bot sin un asiento de pago), y en S y M fuera del nivel 1 la App hace el merge cuando pasan todas sus puertas. La persona revisa en staging lo que quiera, cuando quiera; solo hace el merge de los L, de los que tocan una ruta crítica de nivel 1 o las puertas del propio merge, y abre la PR con el comando que le pasa la sesión de `pnpm work pr`. Aplica los rulesets con la App en el bypass y la quita al llegar el piloto ([branching](branching.md#pull-requests)).

## Not kept open

| Qué | Cuándo se abre |
|---|---|
| Actions | Solo si CI falla y el agente no lo arregla |
| Issue #2, Renovate Dependency Dashboard | Semanal; las PRs de Renovate llegan los lunes |
| Pestaña Security | Revisión mensual ([ADR-0040](../adr/0040-process-metrics-and-monthly-review.md)) |
| Settings, rulesets, Environments | Nunca a mano: `scripts/github/setup-repo.sh` |
| Repo privado `business` y Drive | Discovery |

## Minimal routine

- Diario: tablero "Me toca" y notificaciones.
- Lunes: PRs de Renovate.
- Mensual: Security y Scorecard (junto a la revisión de 15 minutos de [ADR-0040](../adr/0040-process-metrics-and-monthly-review.md)); en modo prelanzamiento, la revisión cuenta también los avisos de `check:pr` del mes.
