# Visión del producto

> Estado: borrador. Nombre: **workampo**. Sin dominio propio hasta el piloto (`*.workampo.workers.dev`); `workampo.com` aparece en los ejemplos como dominio futuro.
> Este documento es de donde salen los PRD. Todo PRD hereda lo que dice aquí sin repetirlo.

## Visión

Una base SaaS multitenant sobre Cloudflare sobre la que montar cualquier negocio: empresas (`companies`), personas (`users`) y membresías (`members`), con una web pública editable por cada empresa. El núcleo no contiene lógica de negocio: la de cada línea de negocio vive en un **módulo** del mismo producto, que cada empresa enciende o apaga ([ADR-0097](../adr/0097-modules-code-and-seams.md), 2026-12-01).

## Política de idioma

| Ámbito | Idioma |
|---|---|
| Código, identificadores, esquema de base de datos, rutas de API, variables de entorno, scripts | **Inglés** |
| Nombres de ficheros y carpetas, ramas, etiquetas de GitHub, dominios (`area:companies`), slugs de ramas | **Inglés** |
| Commits (conventional commits), títulos de PR, nombres de tests, comentarios de código | **Inglés** |
| Palabras clave de los ejemplos (`Given` / `When` / `Then`), nombres de pasos del ciclo (`Discover`, `Specify`…) | **Inglés** |
| `AGENTS.md`, definiciones de agentes, procedimientos (`docs/procedures/`), runbooks, ADRs | **Inglés** (base técnica que leen los agentes) |
| Descripción de procesos, PRDs, specs, discusión en issues y PRs | Español permitido |
| Interfaz de usuario, emails, ayuda (`/docs`), changelog, páginas legales | **Multiidioma (i18n) desde el inicio: `en` por defecto y `es` (es-ES)** (D47) |

- Los términos del sector se usan tal cual (PRD, spec, staging, release, rollback, hotfix, SLO…) y están definidos en `docs/glossary.md`.
- Las landings de empresa están en el idioma que elige cada empresa (su contenido lo escribe ella).

## Requisitos no funcionales globales

Todos los PRDs y tickets los heredan.

- **Aislamiento entre empresas**: ningún dato de una empresa es accesible desde otra. Comprobado por la suite de aislamiento (D29).
- **Seguridad**: checklist de [ADR-0093](../adr/0093-agents-and-harness.md); zonas críticas siempre con revisión de seguridad.
- **Accesibilidad**: WCAG 2.2 AA ([ADR-0093](../adr/0093-agents-and-harness.md)).
- **Internacionalización**: ningún texto visible al usuario en el código; fechas, números y moneda con `Intl` (D47).
- **SEO**: páginas públicas con Lighthouse ≥ 90 en las cuatro categorías ([ADR-0093](../adr/0093-agents-and-harness.md)).
- **Protección de datos**: RGPD (D27).
- **Fiabilidad**: SLOs de D39.
- **Coste**: cero en desarrollo y beta; producción con tráfico real probablemente en Workers Paid (5 $/mes).

## MVP

Lo imprescindible para abrir el producto al primer cliente real. Vive en el milestone [MVP](https://github.com/worKampo/workampo/milestone/1) de GitHub; lo planificado para después, en [Post-MVP](https://github.com/worKampo/workampo/milestone/2). Decidido por la persona el 2026-11-21 (#55) y, en sus etapas, el 2026-12-14 y el 2026-12-22 ([ADR-0094](../adr/0094-product-prds-and-order.md)).

**Etapas del producto** (la persona, 2026-12-14: «un mvp de verdad con al menos 1 modulo de negocio»; en tres fases desde el 2026-12-22):

| Etapa | Qué es |
|---|---|
| **MVP fase 1** | Lo básico: empresa, estructura, equipo y ajustes, con la estructura del código, el harness y los patrones de la app (PRD #71, #379, #602, #380, #381, #11 y #382) |
| **MVP fase 2** | El primer módulo de negocio, **Ganado**: un PRD base y después PRD subordinados. Empieza con un debate amplio con la persona, sigue con el slicing en PRD por temas y cada PRD se trocea en tickets (PRD #475 y #478 a #483) |
| **MVP fase 3** | Lo que falta antes del piloto: backoffice, login propio, borrado y derechos de datos, copias y salida a producción (PRD #14, #474, #16, #17 y #383). La web, la ayuda y las páginas legales (PRD #15) ya están hechas; falta el contenido definitivo de los seis textos legales, que siguen en borrador y no salen en producción |
| **Piloto** | El primer cliente real, sin cobrarle, después de las tres fases. Con él llegan el dominio propio y lo de pago ([ADR-0100](../adr/0100-identity-and-data-residency.md)); hasta entonces, todo a 0 € en `workers.dev` |
| **Lanzamiento** | Clientes que pagan |

Las tres fases viven en el milestone MVP, y Ganado (fase 2) va antes de toda la fase 3, que acaba en «Salida a producción». WorkOS solo sirve en local y staging: ningún usuario real pasa por él, el login propio (código por email y Google, [ADR-0100](../adr/0100-identity-and-data-residency.md)) lo sustituye antes del piloto, y el email del producto va con Brevo (opción 1) o Cloudflare Email Service (opción 2). El código de los módulos de negocio sigue en este repo público; la estrategia de negocio, en el repo privado ([ADR-0101](../adr/0101-public-repo.md)).

**Ninguna idea se queda fuera del proyecto, solo fuera del MVP.** Todo lo nuevo (una idea, una issue, un hallazgo) se captura como issue y se clasifica en uno de los dos milestones. Si solo una parte es imprescindible, se parte: esa parte va al MVP y el resto a Post-MVP, enlazadas entre sí. Una issue sin milestone está sin clasificar (salvo el Dependency Dashboard de Renovate, #2).

El orden de la tabla es el de la cadena de «blocked by» entre PRD en GitHub, y dentro de cada PRD el de sus sub-issues: **GitHub manda; este documento es su espejo, no otra fuente** ([ADR-0094](../adr/0094-product-prds-and-order.md)). Toda issue tiene un PRD padre. Va un PRD por delante: cuando la implementación entra en uno, el siguiente tiene hechos su P1 y su P2 y sus tickets en Ready; el que va después se trocea solo entonces (de uno en uno).

| # | PRD | En el MVP |
|---|---|---|
| 1 | **Organization structure and scoped roles** (PRD #71) | Unidades en árbol y roles fijos por rama (con viewer) |
| 2 | **Estructura del código** (PRD #379) | Entero: la plataforma del servidor en `packages/server`, los repos compartidos, una puerta de exports por capa, la regla de escrituras en D1 y los iconos en línea |
| 3 | **Company history** (PRD #602) | Entero: el registro de cambios de la empresa y su página, Empresa › Historial, con la ficha de cada cambio y los filtros |
| 4 | **Harness y flujo** (PRD #380) | Entero: los tickets se hacen desde la consola con `pnpm go` ([ADR-0108](../adr/0108-tickets-from-the-console.md)), y las ADR consolidadas |
| 5 | **Patrones de la app** (PRD #381) | Entero: las piezas que comparten las pantallas (enlace y ayuda junto al título, drawer, insignias, listados y tabla con vistas) |
| 6 | **Team** (PRD #11) | Como mínimo, invitar y quitar miembros, con rol y unidad |
| 7 | **Ajustes de la empresa y Mi cuenta** (PRD #382) | Entero: nombre e idioma de la empresa, transferir la propiedad, Mi cuenta mínima e Inicio con los primeros pasos |
| 8 | **Ganado G1: censo base** (PRD #475) | Primer PRD del módulo de negocio de la fase 2 (el debate de Ganado fijó siete: G1 a G7) |
| 9 | **Ganado G2: manejos básicos como eventos** (PRD #478) | PRD de Ganado, MVP fase 2 |
| 10 | **Ganado G3: reproducción y manejos de temporada** (PRD #479) | PRD de Ganado, MVP fase 2 |
| 11 | **Ganado G4: motor de eventos y planes, de plataforma** (PRD #480) | Parte de plataforma del motor de eventos y planes que usa Ganado |
| 12 | **Ganado G5: sanidad** (PRD #481) | PRD de Ganado, MVP fase 2 |
| 13 | **Ganado G6: producción mínima** (PRD #482) | PRD de Ganado, MVP fase 2 |
| 14 | **Ganado G7: libros y exportaciones oficiales mínimos** (PRD #483) | PRD de Ganado, MVP fase 2 |
| 15 | **Staff backoffice (MVP)** (PRD #14) | Su corte MVP, el de #331, #332 y #335 a #344: acceso y página Personal del backoffice (alta por invitación, [ADR-0088](../adr/0088-backoffice-staff-joins-by-invitation-with-a-role.md)), empresas con revisión, suspensión, traspaso, «Entrar como» de solo lectura y exportación a petición, usuarios con bloqueo y salud del sistema |
| 16 | **Login propio** (PRD #474) | Entrar con un código por email y con Google, con la sesión y las identidades propias; WorkOS queda solo en local y staging |
| 17 | **Account deletion and data rights** (PRD #16) | Borrar la cuenta y exportar los datos |
| 18 | **Backups and recovery** (PRD #17) | Entero |
| 19 | **Salida a producción** (PRD #383) | Entero: observación, deploy robusto, E2E obligatorio, repaso de seguridad, la deuda marcada y consolidar ADR y docs |

Hecho: **Access and first company** (PRD #10) y **Marketing site, help and legal** (PRD #15: landing, ayuda y páginas legales, con sus textos aún en borrador). Permanente, sin orden ni cierre: **Mantenimiento** (PRD #384), donde entra lo urgente (un fallo en producción, un hallazgo de una revisión) sin esperar a ningún PRD.

De plataforma entran los casos límite del despliegue y de la ventana de observación (#36), las alertas de Sentry (#48) y el check de palabras de cierre con `verify` sin credenciales (#57). En Post-MVP: Plans and billing (#13), Company public site (#12), el resto de Staff backoffice (#377, lo que no está en la tabla de arriba), Global templates (#21), lo técnico que no es importante ahora, en Diferido técnico (#390: las mejoras del proceso #18, #19, #20, #27, #32, #34, la guía de marca fuera del código #60 y los spikes #22 y #24), y el spike #25. La lista viva es el milestone [Post-MVP](https://github.com/worKampo/workampo/milestone/2).

## Roadmap (Now / Next / Later)

Sin fechas comprometidas. El orden es el de la cadena de PRD de GitHub ([ADR-0094](../adr/0094-product-prds-and-order.md): ya no es «por valor y riesgo»); este documento solo la copia. «Next» no es una sección: es el PRD siguiente de la cadena, el primero abierto tras el que se está implementando. Cada fila es un PRD, nombrado por su título; el único identificador es el número de issue ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)).

Columna "Dominios": specs vivas que toca el PRD (`access`, `companies`, `billing`, `public-site`); "(apoyo)" marca etiquetas que solo filtran el tablero (`platform`, `content`, `backoffice`), sin spec viva ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)).

Hecho: **Working foundation** (PRD #4), cerrado el 2026-11-20; **Access and first company** (PRD #10); **Marketing site, help and legal** (PRD #15), con los textos legales aún en borrador.

### Now (MVP, en orden)
| # | PRD | Problema que resuelve | Dominios |
|---|---|---|---|
| 1 | **Organization structure and scoped roles** (PRD #71) | Una empresa es plana: no refleja su estructura interna ni da acceso solo a una parte | `companies`, `access` |
| 2 | **Estructura del código** (PRD #379) | La plataforma del servidor está repartida; lo que se construya antes de ordenarla habrá que moverlo | `platform` (apoyo) |
| 3 | **Company history** (PRD #602) | No se puede saber quién cambió un acceso o una unidad, ni cuándo: un cambio que nadie esperaba no se explica ni se deshace a mano | `companies`, `access` |
| 4 | **Harness y flujo** (PRD #380) | Fricciones del ciclo que se repiten en cada ticket; hasta el 2026-12-10 había issues sin PRD ni orden | `platform` (apoyo) |
| 5 | **Patrones de la app** (PRD #381) | Las pantallas comparten piezas que, hechas en la primera feature que las usa, quedarían a su medida | `platform`, `content` (apoyo) |
| 6 | **Team** (PRD #11) | Una empresa tiene un solo usuario | `companies`, `access` |
| 7 | **Ajustes de la empresa y Mi cuenta** (PRD #382) | Una empresa no puede cambiar su nombre ni su idioma; una persona no tiene página de su cuenta | `companies`, `access` |
| 8 | **Ganado G1: censo base** (PRD #475) | Con la fase 1 hay empresa, estructura y usuarios, pero nadie hace nada con eso: el primer cliente necesita un módulo de negocio | Los fijó su debate (un módulo, [ADR-0097](../adr/0097-modules-code-and-seams.md)) |
| 9 | **Ganado G2: manejos básicos como eventos** (PRD #478) | Parte de lo que el primer cliente necesita de Ganado, el módulo de negocio de la fase 2 | Los fijó su debate |
| 10 | **Ganado G3: reproducción y manejos de temporada** (PRD #479) | Parte de lo que el primer cliente necesita de Ganado, el módulo de negocio de la fase 2 | Los fijó su debate |
| 11 | **Ganado G4: motor de eventos y planes, de plataforma** (PRD #480) | Parte de lo que el primer cliente necesita de Ganado, el módulo de negocio de la fase 2 | Los fijó su debate |
| 12 | **Ganado G5: sanidad** (PRD #481) | Parte de lo que el primer cliente necesita de Ganado, el módulo de negocio de la fase 2 | Los fijó su debate |
| 13 | **Ganado G6: producción mínima** (PRD #482) | Parte de lo que el primer cliente necesita de Ganado, el módulo de negocio de la fase 2 | Los fijó su debate |
| 14 | **Ganado G7: libros y exportaciones oficiales mínimos** (PRD #483) | Parte de lo que el primer cliente necesita de Ganado, el módulo de negocio de la fase 2 | Los fijó su debate |
| 15 | **Staff backoffice (MVP)** (PRD #14) | El equipo no puede ver ni gestionar empresas, dar soporte desde dentro ("Enter as", D50) ni ver la salud del sistema | `access`, `companies`, `backoffice` (apoyo) |
| 16 | **Login propio** (PRD #474) | WorkOS procesa los datos en EE. UU. y solo sirve hasta staging: sin login propio no puede entrar ningún usuario real | `access` |
| 17 | **Account deletion and data rights** (PRD #16) | No se puede borrar ni exportar lo de una empresa | `companies` |
| 18 | **Backups and recovery** (PRD #17) | Solo hay 7 días de Time Travel. Obligatorio antes de abrir a clientes reales | `platform` (apoyo) |
| 19 | **Salida a producción** (PRD #383) | Antes de los primeros usuarios reales, el piloto, faltan observación, deploy robusto, E2E y repaso de seguridad | `platform` (apoyo) |

### Permanente
| PRD | Problema que resuelve | Dominios |
|---|---|---|
| **Mantenimiento** (PRD #384) | Siempre aparece algo urgente que no puede esperar a su PRD; entra aquí y no sigue el orden | `platform` (apoyo) |

### Later (después del MVP)
Su orden se fija cuando entren en la cadena; hasta entonces, la lista no tiene orden, salvo que **Diferido técnico** es el último.

| PRD | Problema que resuelve | Dominios |
|---|---|---|
| **Plans and billing** (PRD #13) | No hay ingresos ni diferencia entre planes | `billing` |
| **Company public site** (PRD #12) | Las empresas no tienen presencia pública | `public-site` |
| **Global templates copied to each company** (PRD #21) | Cada empresa nueva empieza vacía: sin contenido de partida que copiar y personalizar | `companies` |
| **Staff backoffice, después del MVP** (PRD #377) | Quedan fuera del mínimo el «Ver como», la edición dentro de «Entrar como» y la auditoría global del equipo | `access`, `companies`, `backoffice` (apoyo) |
| **Identidad, login y emails, después del MVP** (PRD #385) | Tras el login propio del MVP, faltan el proveedor por empresa y país y los emails con nuestra marca | `access` |
| **Cuenta y empresa, después del MVP** (PRD #386) | Mi cuenta y los Ajustes de la empresa del MVP son mínimos | `companies`, `access` |
| **Organización y equipo, después del MVP** (PRD #387) | Los roles, las etiquetas y los miembros del MVP son fijos y mínimos | `companies`, `access` |
| **App: navegación, avisos y datos, después del MVP** (PRD #388) | La app del MVP no tiene búsqueda, notificaciones, menú por módulos ni informes | `platform` (apoyo) |
| **App móvil** (PRD #389) | No hay app móvil; el trabajo en campo la necesita, también sin conexión | `platform` (apoyo) |
| **Diferido técnico** (PRD #390), el último | Mejoras técnicas y del harness que no son importantes ahora | `platform` (apoyo) |
