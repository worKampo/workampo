# Ir de una página a otra

## Purpose

Qué pasa al abrir la app y al cambiar de página: dónde empieza quien usa el teclado o un lector de pantalla, y qué se ve mientras la página llega.

Lo nota cualquiera que use worKampo, sobre todo quien no usa el ratón o tiene una conexión lenta.

Antes de leer las reglas:

- El **foco** es el sitio de la pantalla donde actúa el teclado. El lector de pantalla lee lo que lo tiene.
- El **esqueleto** es el dibujo de una página que ocupa su sitio mientras llegan sus datos.
- El **cargador** es la espera a pantalla completa, sin menú, de cuando la app o la empresa aún no han llegado.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Lo que lleva cada página, como su enlace o su ayuda, está en [las páginas](pages.md), y el menú lateral, en [el menú](menu.md).

## Rules

### El teclado y el foco

#### La app se puede usar con teclado y lector de pantalla desde que carga

Último ticket: #92

```gherkin
@id:companies-92-10
Example: El primer foco salta al contenido y la pestaña nombra la página y la empresa
  Given abro el inicio de mi empresa
  Then el primer elemento con foco es "Saltar al contenido"
  And el título de la pestaña es "Inicio · Northwind Logistics · worKampo"

@id:companies-92-11
Example: Una carga lenta muestra el cargador de la app, quieto con movimiento reducido
  Given la app tarda más de 300 ms en tener el layout
  Then veo el cargador de la app
  And con movimiento reducido el cargador no se anima
```

#### Al cambiar de página el foco va a su título, salvo que la página lo ponga en otro sitio

Último ticket: #167

Vale para todas las páginas, dentro y fuera de una empresa. Abrir la app no es cambiar de página. Tampoco lo es lo que solo cambia la búsqueda o el `#` de la dirección: abrir una ficha, filtrar o cambiar de pestaña.

```gherkin
@id:companies-167-1
Example: Al cambiar de página, el foco va a su título
  Given estoy en Estructura
  When abro Equipo desde el menú
  Then el foco está en el título "Equipo", sin anillo a la vista

@id:companies-167-2
Example: La primera carga no mueve el foco
  Given abro la app desde un enlace
  When pulso Tab
  Then el foco llega a "Saltar al contenido"

@id:companies-167-3
Example: Abrir una ficha o buscar no cuenta como cambiar de página
  Given estoy en Equipo
  When abro la ficha de "Ana"
  Then el foco va a la ficha, y no al título "Equipo"
  When la cierro y busco en la lista
  Then el foco sigue en el buscador

@id:companies-167-4
Example: En el móvil, tras elegir en el menú
  Given uso un móvil con el menú abierto
  When elijo "Equipo"
  Then el menú se cierra y el foco está en el título "Equipo"

@id:companies-167-5
Example: Si la página tarda, el foco espera a su título
  Given los datos de Equipo tardan
  When abro Equipo y veo su esqueleto
  Then el foco no va al esqueleto
  And al llegar los datos va al título "Equipo"

@id:companies-167-6
Example: Si la página pone el foco en otro sitio, manda la página
  Given estoy en Inicio
  When abro un enlace a la ficha de "Ana" en Equipo
  Then el foco está en la ficha

@id:companies-167-9
Example: Si la página empieza por un formulario, el foco se queda en su primer campo
  Given estoy en Inicio
  When voy a crear empresa
  Then el foco está en el campo "Nombre de la empresa", y no en el título

@id:companies-167-10
Example: Si ya escribo en la página nueva, el foco se queda donde escribo
  Given acabo de llegar a Equipo
  When escribo enseguida en el buscador
  Then el foco sigue en el buscador y no se pierde ninguna letra

@id:companies-167-7
Example: Atrás hace lo mismo que un enlace
  Given he ido de Estructura a Equipo
  When vuelvo atrás
  Then el foco está en el título "Estructura", sin desplazar la página
```

### Mientras carga

#### Al ir de una página a otra de la empresa, el menú se queda y solo espera el contenido

Último ticket: #718

```gherkin
@id:companies-718-1
Example: Los textos de una página llegan junto con sus datos
  Given Estructura, Equipo o Historial sin abrir todavía
  When la abro
  Then la app pide todos sus textos mientras llegan los datos, también los que usa de otras páginas
  And al pintarla ya no pide ninguno

@id:companies-718-2
Example: Si los textos no llegan, la página se abre igual
  Given los textos de una página fallan
  When la abro
  Then veo la página con sus datos

@id:companies-718-3
Example: Una página rápida no enseña ninguna carga
  Given el inicio de mi empresa abierto y Estructura sin abrir todavía
  When elijo Estructura y todo llega en menos de 300 ms
  Then paso a Estructura sin ver ninguna carga
  And el menú no se mueve

@id:companies-718-4
Example: Una página lenta enseña su esqueleto en el contenido
  Given las respuestas tardan 1,5 segundos
  When elijo Equipo
  Then durante 300 ms sigue la página anterior
  And después el contenido enseña el esqueleto de Equipo, con su título y su ancho
  And el menú sigue en su sitio y marca Equipo
  And al llegar los datos veo Equipo

@id:companies-718-5
Example: Unos textos lentos tampoco tapan el menú
  Given lo único que tarda son los textos de la página
  When elijo Equipo
  Then el menú sigue a la vista
  And nunca sale el cargador de toda la pantalla

@id:companies-718-6
Example: Una página ya abierta sale al momento
  Given ya había abierto Estructura
  When vuelvo a ella desde el inicio
  Then sale al momento, sin esqueleto

@id:companies-718-7
Example: Los datos fallan con el esqueleto a la vista
  Given veo el esqueleto de una página
  When sus datos fallan
  Then veo el aviso de error de esa página, con el menú en su sitio

@id:companies-718-8
Example: Al entrar por la dirección de una página espera toda la pantalla
  Given la app sin abrir y una conexión lenta
  When entro en la dirección de Equipo
  Then veo el cargador de toda la pantalla hasta que salen el menú y la página

@id:companies-718-9
Example: Buscar en una lista no enseña el esqueleto
  Given una lista abierta
  When busco en ella
  Then siguen sus filas hasta que llegan las nuevas, sin esqueleto

@id:companies-718-10
Example: Con movimiento reducido el esqueleto está quieto
  Given pido movimiento reducido en mi dispositivo
  When una página tarda y enseña su esqueleto
  Then el esqueleto no se anima

@id:companies-718-11
Example: Al cambiar a otra empresa espera toda la pantalla
  Given el inicio de una empresa abierto y otra empresa que tarda más de 300 ms
  When cambio a la otra
  Then veo el cargador de toda la pantalla, sin el menú de la anterior
  And al llegar veo la otra empresa con su menú

@id:companies-718-12
Example: Si el esqueleto no se puede descargar, la empresa se abre igual
  Given el esqueleto de las páginas no se descarga
  When entro en una empresa y abro una página que tarda
  Then el menú sigue a la vista mientras espero
  And al llegar los datos veo la página
```

## Terms

- [company](../../../../docs/glossary.md#company)

## Out of scope

- El título de la ventana de cada página, su enlace y su ayuda: [pages.md](pages.md).
- Qué enseña el menú y cómo se abre en el móvil: [menu.md](menu.md).
