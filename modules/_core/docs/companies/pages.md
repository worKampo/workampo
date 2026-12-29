# Las páginas

## Purpose

Lo que todas las páginas de la app hacen igual, sea cual sea su tema: copiar su enlace, abrir la ayuda, recordar en la dirección qué tienes abierto y usarse con el teclado. También las pantallas de fuera de una empresa y las que avisan de que algo ha ido mal.

Lo nota cualquiera que use worKampo, esté o no en una empresa.

Antes de leer las reglas:

- Un **drawer** es el panel que se abre a un lado, encima de la página, por ejemplo con una ficha.
- Una **página de sistema** es la que sale cuando algo no existe o falla.
- El **«?»** junto a un título abre la ayuda. Cada página tiene ya su **clave**, el nombre con el que se buscará su artículo, pero hoy el «?» lleva siempre a la portada de la ayuda.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

El menú lateral está en [el menú](menu.md), y lo que se ve al no tener permiso, en [permisos](permissions.md).

## Rules

### Copiar un enlace o un dato

#### Toda página lleva junto a su título un icono que copia su enlace, y se ve siempre en táctil

Último ticket: #359

```gherkin
@id:companies-359-1
Example: Copiar el enlace de una página
  Given que estoy en Inicio de la empresa «acme»
  When paso el ratón por el título y pulso el icono de enlace
  Then se copia la URL de la página
  And sale el aviso «Enlace copiado»

@id:companies-359-2
Example: El navegador no deja copiar
  Given que el navegador no da permiso para escribir en el portapapeles
  When pulso el icono de enlace
  Then sale un aviso de error con la URL, para copiarla a mano

@id:companies-359-3
Example: En táctil el icono se ve siempre
  Given que uso la app en un móvil
  Then el icono de enlace se ve junto al título sin pasar el dedo
```

#### Un dato se copia junto a él, en su ficha o en la vista rápida del avatar, nunca desde la tabla ni desde el menú de su fila

Se ve siempre si copiar es a lo que se viene (el enlace de una invitación, la referencia de un error); si es un extra, al pasar el ratón por su línea o al llegar con el teclado, y siempre en táctil. Oculto guarda su sitio. La cadena para un enlace y dos hojas para un dato (email, código). Solo se copia lo que se pegaría en otro sitio: no nombres, fechas ni cantidades.

Último ticket: #685

```gherkin
@id:companies-685-8
Example: Copiar el código de una unidad con el teclado
  Given abro la ficha de "Finca El Robledal", que tiene código
  When llego con el teclado al botón de copiar su código
  Then el botón se ve, y al pulsarlo el código queda en el portapapeles

@id:companies-685-4
Example: Copiar el email de una persona en su ficha
  Given abro la ficha de "Ana" en Equipo
  When pulso "Copiar email" junto a su email
  Then su email queda en el portapapeles y sale el aviso "Email copiado"

@id:companies-685-5
Example: La fila del Propietario y la tuya no tienen menú de acciones
  Given estoy en la lista de Equipo
  When miro la fila del Propietario y la mía
  Then no tienen menú de acciones
  And la de cualquier otra persona sí, con "Dar acceso…" (#413)
```

### Lo abierto va en la dirección

#### Las pestañas de una página van en la URL, sin la de por defecto

La primera página que las usa es [Empresa › Roles](roles.md), con un rol en cada una.

Último ticket: #408

```gherkin
@id:companies-359-4
Example: La pestaña va en la URL
  Given estoy en Empresa › Roles en el móvil, con «Administrador» por defecto
  When elijo «Miembro» y recargo, o abro el enlace copiado
  Then se abre «Miembro»
  And la pestaña por defecto no añade nada a la URL
```

#### El drawer abierto vive en la URL de su página

Último ticket: #369

```gherkin
@id:companies-369-5
Example: El enlace del drawer abre el drawer
  Given que tengo abierto el drawer «?item=7» de la página de prueba
  When copio su enlace y lo abro en otra pestaña
  Then se abre la página con ese drawer abierto
```

### La ayuda

#### El «?» de ayuda se ve siempre mientras la ayuda esté encendida, y enlaza a la clave sacada de la ruta

Último ticket: #359

```gherkin
@id:companies-359-5
Example: La ayuda se ve siempre
  Given que la ayuda está encendida
  When abro el selector de empresas
  Then el «?» se ve junto al título sin pasar el ratón

@id:companies-359-6
Example: El enlace de ayuda sale de la ruta
  Given que estoy en Inicio de la empresa «acme»
  Then el «?» enlaza a «/docs/home», sin el slug de la empresa
  And en el selector de empresas enlaza a «/docs/companies»

@id:companies-359-7
Example: Sin la ayuda encendida no hay «?»
  Given que la ayuda está apagada
  When abro cualquier página
  Then no sale el «?»
```

#### La comprobación de la ayuda lista las claves sin artículo sin fallar, y falla con los artículos sin página

Último ticket: #359

```gherkin
@id:companies-359-8
Example: Qué falta por escribir
  Given que existe el artículo «home» y no el de «companies»
  When lanzo la comprobación de la ayuda
  Then el informe lista «companies» como clave sin artículo
  And la comprobación no falla

@id:companies-359-9
Example: Un artículo sin página falla
  Given que existe el artículo «team/old» y la app no tiene esa clave
  When lanzo `pnpm check:repo`
  Then falla y nombra «team/old»
```

#### Las páginas de sistema y la entrada no llevan enlace ni ayuda, y una página puede cambiar su clave de ayuda

Último ticket: #359

```gherkin
@id:companies-359-10
Example: Las páginas de sistema no llevan enlace ni ayuda
  Given que abro una página que no existe dentro de «acme»
  Then la página «no encontrada» no tiene icono de enlace ni «?»
  And la comprobación de la ayuda no la lista como clave sin artículo

@id:companies-359-11
Example: Una página cambia su clave de ayuda
  Given una página de prueba que declara «help: 'home#primeros-pasos'»
  Then su «?» enlaza a «/docs/home#primeros-pasos»
```

#### El «?» del drawer enlaza a la clave de su página más el nombre de su parámetro

La segunda línea del ejemplo aprobado (si ese artículo no existe, la ayuda muestra el de la página) es del centro de ayuda (PRD #15), que aún no existe: aquí el «?» ya enlaza a la clave final.

Último ticket: #369

```gherkin
@id:companies-369-6
Example: El «?» del drawer enlaza a su clave
  Given que tengo abierto el drawer de la página de prueba
  Then su «?» enlaza a «/docs/<página>/item»
```

#### La comprobación de la ayuda lee los drawers declarados por las rutas

Último ticket: #369

```gherkin
@id:companies-369-7
Example: La comprobación de la ayuda ve los drawers
  Given que la página de prueba declara su drawer «item» y no existe su artículo
  When lanzo la comprobación de la ayuda
  Then el informe lista «<página>/item» como clave sin artículo
```

### El menú de usuario

#### En mi menú de usuario cambio el idioma y el tema en una línea cada uno, y los avisos de esos cambios salen fuera del menú

Último ticket: #279

```gherkin
@id:companies-279-1
Example: Cambiar el idioma con un clic en el menú de usuario
  Given la app está en español
  When abro mi menú de usuario y elijo "CA"
  Then la app pasa a catalán sin recargar
  And el menú sigue abierto con "CA" marcado

@id:companies-279-2
Example: Un fallo al cambiar el idioma sale en un toast y no cambia nada
  Given la app está en español
  And guardar el idioma en mi cuenta falla
  When abro mi menú de usuario y elijo "EN"
  Then la app sigue en español con "ES" marcado
  And veo un aviso fuera del menú: "No se pudo cambiar el idioma"

@id:companies-279-3
Example: El tema elegido se recuerda en el mismo navegador
  Given el tema es "Como el sistema" y el sistema está en claro
  When abro mi menú de usuario y elijo "Oscuro"
  Then la app pasa a oscuro al instante
  And al volver a abrir la app en ese navegador sigue en oscuro desde el primer pintado

@id:companies-279-4
Example: Con "Como el sistema" el tema sigue al sistema
  Given el tema es "Como el sistema"
  When el sistema pasa de claro a oscuro
  Then la app pasa a oscuro
```

#### Con sesión, las pantallas fuera de una empresa muestran mi avatar arriba a la derecha, y desde él cambio idioma o tema o cierro sesión

Último ticket: #280

```gherkin
@id:companies-280-1
Example: Con sesión, el avatar abre el menú de usuario
  Given he entrado como "ana@example.com" y no estoy en ninguna empresa
  When abro el selector de empresas
  Then arriba a la derecha veo mi avatar
  When lo pulso
  Then se abre el menú de usuario con mi email, el idioma, el tema y "Cerrar sesión"

@id:companies-280-2
Example: Cerrar sesión desde el selector de empresas
  Given he entrado y estoy en el selector de empresas
  When abro mi avatar y elijo "Cerrar sesión"
  Then vuelvo a la página de entrada
```

### Las pantallas fuera de una empresa y las de sistema

#### Las páginas de sistema no muestran ni idioma ni cuenta, y dicen con su icono qué ha pasado

Último ticket: #280

```gherkin
@id:companies-280-3
Example: Las páginas de sistema no muestran ni idioma ni cuenta
  Given abro una dirección que no existe
  Then veo "Página no encontrada" con su icono junto al título
  And arriba a la derecha no hay nada
```

#### Una tarjeta que no cabe en la ventana empieza arriba y la página hace scroll entera hasta el pie

Último ticket: #280

```gherkin
@id:companies-280-4
Example: Una tarjeta que no cabe empieza arriba
  Given una ventana de poca altura
  When abro crear empresa
  Then la barra y el principio de la tarjeta se ven enteros
  And la página hace scroll hasta el pie
```

#### Cada pantalla nombra la pestaña con su título, también fuera de una empresa, y una nueva no puede salir sin él

Último ticket: #167

```gherkin
@id:companies-315-1
Example: Cada pantalla fuera de una empresa nombra la pestaña
  Given he entrado y no estoy en ninguna empresa
  When abro el selector de empresas
  Then el título de la pestaña es "Elige una empresa · worKampo"
  When abro crear empresa
  Then el título de la pestaña es "Crear empresa · worKampo"

@id:companies-167-8
Example: Una página nueva sin título
  Given una página que no pone su título de ventana
  When se pasan los tests
  Then fallan y dicen cuál es
```

### El teclado y la carga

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

@id:companies-167-7
Example: Atrás hace lo mismo que un enlace
  Given he ido de Estructura a Equipo
  When vuelvo atrás
  Then el foco está en el título "Estructura", sin desplazar la página
```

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

### Sobre worKampo

#### «Sobre worKampo» dice qué versión de la web tiene cargada el navegador, fuera del menú de usuario, que es solo de la cuenta

Último ticket: #446

```gherkin
@id:companies-266-1
Example: «Sobre worKampo» muestra la versión de la web
  Given la web cargada es la versión "3fa9c1e07b2d" del 4 de diciembre de 2026
  And la app está en español
  When abro «Sobre worKampo», el ⓘ junto a «Inicio» en la fila de arriba del menú lateral
  Then su menú se abre hacia abajo con Ayuda (con el «?» de la ayuda de la página) y Novedades (con un megáfono)
  And veo "Versión del 4 dic 2026 · 3fa9c1e07b2d"
  And mi menú de usuario no muestra la versión

@id:companies-266-2
Example: La versión se copia con un clic
  Given tengo abierto «Sobre worKampo»
  When elijo la versión
  Then el portapapeles tiene "3fa9c1e07b2d"
  And veo un aviso de la app, fuera del menú, que dice que se ha copiado

@id:companies-266-3
Example: Novedades abre el changelog
  Given tengo abierto «Sobre worKampo»
  When elijo "Novedades"
  Then se abre la página de novedades del sitio público en otra pestaña

@id:companies-266-4
Example: La copia falla y la versión se puede seleccionar
  Given tengo abierto «Sobre worKampo»
  And el navegador no deja usar el portapapeles
  When elijo la versión
  Then veo un aviso de error de la app que dice "No se ha podido copiar. Selecciona la versión y cópiala."
  And el menú sigue abierto con la versión "3fa9c1e07b2d" como texto que puedo seleccionar
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [user](../../../../docs/glossary.md#user)
- [slug](../../../../docs/glossary.md#slug)
- [code (`altKey`)](../../../../docs/glossary.md#code-altkey)

## Out of scope

- Lo que dicen los artículos de la ayuda: contenido de producto, fuera de las specs. Dónde está la ayuda: [`public-site`](../public-site.md).
- La pantalla de entrada: [`access`](../access.md).
- «No tienes acceso a esto»: [permissions.md](permissions.md).
