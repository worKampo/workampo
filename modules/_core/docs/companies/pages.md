# Las páginas

## Purpose

El saludo del inicio, y lo que todas las páginas de la app hacen igual, sea cual sea su tema: copiar su enlace, abrir la ayuda y recordar en la dirección qué tienes abierto. También las pantallas de fuera de una empresa y las que avisan de que algo ha ido mal.

Lo nota cualquiera que use worKampo, esté o no en una empresa.

Antes de leer las reglas:

- Un **drawer** es el panel que se abre a un lado, encima de la página, por ejemplo con una ficha.
- Una **página de sistema** es la que sale cuando algo no existe o falla.
- El **«?»** junto a un título abre la ayuda. Cada página tiene su **clave**, el nombre con el que se busca su guía; si aún no la tiene, el «?» lleva a la más cercana o a la portada de la ayuda.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

El menú lateral está en [el menú](menu.md); el teclado y la carga, en [ir de una página a otra](navigation.md), y lo que se ve al no tener permiso, en [permisos](permissions.md).

## Rules

### El inicio

#### El inicio de una empresa me saluda por mi nombre y dice el día y mi rol

- El día es el de mi dispositivo, en el idioma de la app. De mi nombre sale solo la primera palabra.
- El rol lleva a la página de [roles](roles.md). Con varios accesos dice el de la empresa entera, si lo tengo, o el más fuerte, y cuántos más tengo. Los accesos en unidades desactivadas no cuentan.
- La pestaña del navegador sigue diciendo «Inicio» y la empresa.

Último ticket: #770

```gherkin
@id:companies-770-1
Example: El saludo de quien es propietario
  Given me llamo Ana Ruiz, soy propietario de "Northwind Logistics" y hoy es 14 de diciembre
  When abro el inicio
  Then leo "Lunes, 14 de diciembre", "Hola, Ana" y "Propietario de toda la empresa"

@id:companies-770-2
Example: El rol dice en qué unidad es
  Given mi único acceso es Administrador en Sede Norte
  When abro el inicio
  Then leo "Administrador en Sede Norte", y al pulsarlo llego a Roles

@id:companies-770-3
Example: Una cuenta sin nombre
  Given mi cuenta no tiene nombre
  When abro el inicio
  Then leo "Hola"

@id:companies-770-4
Example: Varios accesos
  Given soy Miembro en Almacén Norte y Lector en Sede Sur
  When abro el inicio
  Then leo "Miembro en Almacén Norte y 1 más"
```

#### Una empresa nueva ve en el inicio sus primeros pasos hasta que los termina

- Son tres, en el orden del menú de Empresa: «Revisa tu empresa» (el nombre y el idioma por defecto), «Organiza tu estructura» e «Invita a tu equipo». Van en una fila en ordenador y tableta, y uno debajo de otro en el móvil. Los ven el propietario y los administradores de toda la empresa; los demás leen «Todo en orden» y el servidor no les dice nada de los pasos.
- Un paso está hecho cuando ha ocurrido, y para toda la empresa. El primero, si alguien cambió el nombre o el idioma por defecto, o pulsó «Está bien así». El segundo, si alguien añadió un lugar, aunque después se desactivara, o pulsó «Está bien así», para quien trabaja en un solo sitio. El tercero, si se envió alguna invitación, aunque se anulara, o si hay o ha habido más de una persona.
- «Está bien así» es de quien puede cambiar los datos de la empresa, no cambia nada y queda en el [historial](history.md) una sola vez por paso, sin «Deshacer».
- Las empresas que ya existían siguen la misma regla: a la que no tiene ningún lugar añadido le sale ese paso.
- Cada persona los pliega en su navegador, para cada empresa. Al cerrar sesión se olvida, como lo plegado del menú.
- Con los tres hechos desaparecen para siempre. Si no se pueden leer, el inicio sale sin ellos y sin su línea.

Último ticket: #830

```gherkin
@id:companies-361-1
Example: Una empresa recién creada
  Given acabo de crear "Acme"
  When abro el inicio
  Then veo los pasos, ninguno hecho
  And leo "Te quedan 3 pasos para ponerla en marcha"

@id:companies-361-2
Example: El primer paso, hecho con un cambio
  When cambio el idioma por defecto en Configuración y vuelvo al inicio
  Then "Revisa tu empresa" dice "Hecho" y no tiene botones
  And leo "Te quedan 2 pasos para ponerla en marcha"

@id:companies-361-3
Example: El último paso
  Given "Revisa tu empresa" y "Organiza tu estructura" están hechos
  When envío la primera invitación y vuelvo al inicio
  Then los primeros pasos ya no están, tampoco para los demás administradores
  And leo "Todo en orden"

@id:companies-361-4
Example: Quien no los ve
  Given soy miembro, o administrador solo de "Sede Norte"
  When abro el inicio
  Then leo "Todo en orden", sin primeros pasos

@id:companies-361-5
Example: Una empresa que ya tenía equipo
  Given una empresa de antes de los primeros pasos, con cuatro personas
  Then "Invita a tu equipo" sale ya hecho

@id:companies-361-6
Example: Los datos ya estaban bien
  Given "Revisa tu empresa" está pendiente
  When pulso "Está bien así"
  Then dice "Hecho" para toda la empresa, sin que cambie ningún dato
  And el historial dice "Dio por buenos los datos de la empresa"

@id:companies-361-7
Example: Plegarlos
  When pulso "Primeros pasos" y recargo la página
  Then solo veo esa línea con su progreso
  And otro administrador los sigue viendo desplegados

@id:companies-361-8
Example: El saludo lleva a los pasos
  Given los tengo plegados
  When pulso "Te quedan 3 pasos para ponerla en marcha"
  Then se despliegan y el foco va a su título

@id:companies-361-9
Example: Dos personas a la vez
  Given dos administradores pulsan "Está bien así" a la vez
  Then los dos ven el paso hecho y el historial tiene una sola entrada

@id:companies-830-1
Example: Los tres pasos, en orden
  Given acabo de crear "Acme"
  When abro el inicio
  Then veo "Revisa tu empresa", "Organiza tu estructura" e "Invita a tu equipo", en ese orden

@id:companies-830-2
Example: Añadir un lugar completa el segundo paso
  Given "Organiza tu estructura" está pendiente
  When añado "Almacén Norte" y vuelvo al inicio
  Then "Organiza tu estructura" dice "Hecho", también para los demás administradores
  And sigue hecho aunque después lo desactive

@id:companies-830-3
Example: Quien trabaja en un solo sitio
  Given una empresa nueva, sin ningún lugar añadido
  When pulso "Está bien así" en "Organiza tu estructura"
  Then dice "Hecho" para toda la empresa, sin que cambie nada
  And el historial dice una sola vez "Dio por buena la estructura"
```

#### La dirección de la empresa se copia desde su tarjeta del inicio

Último ticket: #770

```gherkin
@id:companies-770-5
Example: Copiar la dirección
  Given estoy en el inicio de mi empresa
  When pulso el botón de copiar de "Tu dirección"
  Then se copia la dirección de la app de la empresa, entera
  And sale el aviso «Enlace copiado»
```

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

Lleva también a «Mi cuenta», que está en [la cuenta](../access/account.md).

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
  Then se abre el menú de usuario con mi email, "Mi cuenta", el idioma, el tema y "Cerrar sesión"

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

### Sobre worKampo

#### «Sobre worKampo» dice qué versión de la web tiene cargada el navegador, fuera del menú de usuario, que es solo de la cuenta

También lleva a la ayuda, a las novedades y, cuando [están publicados](../public-site/legal.md), a la privacidad y a los términos.

Su última línea lleva el logo del producto, su nombre y, debajo, la fecha de la versión y los 7 primeros caracteres de su código. Al pulsarla se copia el código entero.

Último ticket: #830

```gherkin
@id:companies-266-1
Example: «Sobre worKampo» muestra la versión de la web
  Given la web cargada es la versión "3fa9c1e07b2d" del 4 de diciembre de 2026
  And la app está en español
  When abro «Sobre worKampo», el ⓘ junto a «Inicio» en la fila de arriba del menú lateral
  Then su menú se abre hacia abajo con Ayuda (con el «?» de la ayuda de la página) y Novedades (con un megáfono)
  And su última línea dice "worKampo" con su logo y, debajo, "4 dic 2026 · 3fa9c1e"
  And mi menú de usuario no muestra la versión

@id:companies-266-2
Example: La versión se copia con un clic
  Given tengo abierto «Sobre worKampo»
  When elijo la versión
  Then el portapapeles tiene "3fa9c1e07b2d"
  And veo un aviso de la app, fuera del menú, que dice que se ha copiado

@id:companies-830-5
Example: La versión sale corta y se copia entera
  Given la última línea de «Sobre worKampo» dice "4 dic 2026 · 3fa9c1e"
  When la pulso
  Then el portapapeles tiene "3fa9c1e07b2d"

@id:companies-266-3
Example: Novedades abre el changelog
  Given tengo abierto «Sobre worKampo»
  When elijo "Novedades"
  Then se abre la página de novedades del sitio público en otra pestaña, en mi idioma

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

- Lo que dicen los artículos de la ayuda: contenido de producto, fuera de las specs. Dónde está la ayuda: [`public-site`](../public-site/help.md).
- La pantalla de entrada: [`access`](../access/README.md).
- El foco al cambiar de página y lo que se ve mientras carga: [navigation.md](navigation.md).
- «No tienes acceso a esto»: [permissions.md](permissions.md).
