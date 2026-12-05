# Branching

Ramas, PRs y despliegue. El porqué: [ADR-0023](../adr/0023-branching-and-deployment.md), [ADR-0013](../adr/0013-ci-cd-with-github-actions.md), [ADR-0042](../adr/0042-traceability.md).

## Path

```
feature|bugfix|hotfix/<issue>-<slug>  <- desde master
  -> PR a master (CI + review de IA; reviews atendidas)
  -> momento 2: la persona comprueba en local y aprueba -> squash merge
  -> deploy automático a staging -> smoke
  -> momento 3: la persona prueba lo marcado y aprueba -> producción (el mismo commit)
  -> ventana de observación limpia -> Close
```

En [modo prelanzamiento](cycle.md#pre-launch-mode) ([ADR-0083](../adr/0083-pre-launch-mode.md)) el camino acaba antes: el deploy a staging con su smoke en verde cierra el ticket (Close), y producción va por lotes, cuando la persona lanza a mano el job de producción de `deploy.yml`; la ventana de observación juzga cada lote.

## Branch name

- Formato `<tipo>/<issue>-<slug>` sobre un issue abierto; la regex que valida CI y un ejemplo: [traceability](../procedures/traceability.md#formats-by-piece).
- La crea `pnpm work start <n>` desde `master` al día ([work](../procedures/work.md)). Sin `gh issue develop`: una rama enlazada en *Development* hace que GitHub cierre la issue al mergear, antes de la ventana de observación ([ADR-0067](../adr/0067-ticket-branches-not-linked.md)).

## Pull requests

- Solo hay CI en PRs (`on: pull_request`); empieza con `pnpm work pr` ([work](../procedures/work.md)).
- Título, cuerpo, labels, commits, trailers, autor y lo que no llega a `master`: formatos y comprobaciones de CI en [traceability](../procedures/traceability.md). Nunca una palabra de cierre antes de `#n`: el ticket lo cierra el orchestrator tras la ventana de observación limpia (en modo prelanzamiento, el job de staging tras su smoke).
- Un push nuevo descarta la aprobación (el ruleset exige aprobación posterior al último push): la persona aprueba otra vez.
- Desde el ticket 130 la persona abre las PR, y GitHub no deja aprobar la propia: las mergea con «Bypass requirements», que solo salta la aprobación del ruleset `master`. El ruleset `master-checks` (CI verde, historial lineal, sin borrado ni force push) no tiene excepción para nadie, y ninguna App la tiene en ninguno. La aprobación tiene que ser de un code owner, la cuenta del proyecto (`.github/CODEOWNERS`): una App puede aprobar una PR que no abrió, pero nunca es code owner. Con permisos de administración, la persona puede editar o desactivar los propios rulesets; los cambios van por `.github/rulesets/` y `scripts/github/setup-repo.sh` (la persona, 2026-12-01, ticket 230).

## Merge

- `master` protegida: PR obligatoria, CI verde, rama al día, aprobación humana o, en una PR de la persona, su excepción.
- **Squash merge**: un ticket, un commit, un revert.
- Features grandes o arriesgadas van tras un feature flag: desplegar no es activar.

## Bugfix vs hotfix

Por urgencia, no por dónde se detecta.

| Rama | Cuándo | Camino |
|---|---|---|
| `bugfix/` | Bug que no llegó a producción, o que en producción puede esperar (SEV3) | Ciclo normal |
| `hotfix/` | Bug en producción que afecta a usuarios y no puede esperar (SEV1/SEV2) | Primero apagar el flag o rollback; camino S, con los reviewers de L si toca zona crítica; prioridad máxima; **pasa por staging**; lo confirma la persona |

## Revert before fixing

`master` siempre es desplegable: ante un `master` roto se revierte antes de arreglar encima.

- Smoke de staging falla: revert en `master` si no se arregla ya, `bugfix/` y se repite. No se promueve mientras tanto.
- Fallo en producción: apagar el flag o `wrangler rollback` (no revierte datos ni esquema), luego `hotfix/` que vuelve a pasar por staging.

## Deploys

- Nunca se despliega ni migra sin `--env` explícito (`stg` / `prod`).
- `prod` es un GitHub Environment con revisor obligatorio (la persona).
- Previews por PR: aplazadas.
