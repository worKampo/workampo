# Public site

## Purpose

Lo que se puede ver de worKampo sin entrar en la app: su web, que explica qué es y lleva a entrar, su ayuda, sus novedades y sus textos legales. También será el sitio de la página pública de cada empresa, con el contenido que ella escriba, que aún no existe.

Lo usa quien está conociendo worKampo, y quien ya lo usa y busca ayuda.

Antes de leer las reglas:

- Una **landing** es una página de presentación. Hoy solo hay una, la de worKampo.
- La web y la ayuda están en español, inglés y catalán, y cada idioma tiene su propia dirección.
- La ayuda se abre desde la app con el «?» que hay junto a los títulos. Una **guía** explica una pantalla, y el «?» lleva a la de la pantalla en la que estás.

Cómo se ve el «?» dentro de la app está en [las páginas](companies/pages.md), y las pantallas para entrar, en [acceso](access/sign-in.md).

## Rules

La landing de cada empresa no tiene reglas todavía: las primeras llegan con el PRD #12 «Company public site».

### La web de worKampo está en `/`, en el idioma del navegador (inglés si no es español, inglés ni catalán), y lleva a entrar

Todos los enlaces de la web que llevan a la entrada, los de entrar y los de «Empieza gratis», le pasan el idioma de la página: [cómo lo usa la entrada](access/sign-in.md). En inglés el de entrar dice «Open app», porque con la sesión abierta lleva directo dentro. Quien prefiere hablar antes tiene «¿Hablamos?» en la portada.

La web dice que worKampo está en fase piloto y no pide tarjeta, solo al final, junto al botón. Nunca dice «gratis para siempre».

Último ticket: #794

```gherkin
@id:public-site-435-1
Example: La landing en la raíz
  Given no tengo sesión y mi navegador pide español
  When abro "/"
  Then veo "Tu ganado al día, sin papeles sueltos" y debajo su línea
  And "Entrar" en la cabecera y "Empieza gratis" en la portada, que llevan a la entrada en español

@id:public-site-794-1
Example: Hablar antes de empezar
  Given estoy en la portada de la landing
  When pulso "¿Hablamos?"
  Then bajo a la sección de contacto

@id:public-site-794-2
Example: Es una prueba piloto
  When bajo hasta "El primer número lo pones tú"
  Then junto al botón dice "Estamos en fase piloto. Sin tarjeta."
  And en la portada no lo dice

@id:public-site-435-2
Example: Con sesión, "Entrar" lleva dentro
  Given tengo sesión
  When pulso "Entrar" en la landing
  Then llego a mi empresa sin volver a entrar

@id:public-site-778-1
Example: El enlace en inglés
  When leo la landing o la ayuda en inglés
  Then el enlace para entrar dice "Open app", en la cabecera y en el pie
```

### La landing es siempre oscura; solo las capturas de la app siguen el tema del sistema

Último ticket: #435

```gherkin
@id:public-site-435-3
Example: Siempre oscura
  Given en la app elegí el tema claro
  When abro la landing
  Then se ve con sus colores oscuros desde el primer pintado

@id:public-site-435-4
Example: Las capturas, como el sistema de quien visita
  Given mi dispositivo usa el tema claro
  When abro la landing
  Then las dos capturas de la app se ven claras
  And el resto de la página sigue oscuro
```

### Al compartir la dirección de la landing salen su título y la línea de la portada, en el idioma de esa dirección, con una imagen

La imagen es la misma en los tres idiomas: la foto de la portada y la marca, sin más texto.

Último ticket: #794

```gherkin
@id:public-site-794-8
Example: Compartir en catalán
  When comparto la dirección de la landing en catalán
  Then el título y la descripción salen en catalán, con la foto y la marca
```

### La landing cabe entera en un móvil de 320 px

Último ticket: #794

```gherkin
@id:public-site-794-6
Example: En un móvil de 320 px
  When abro la landing
  Then nada se corta ni hay scroll lateral
```

### La foto de la portada dice de quién es, en la propia foto

Su autor y su licencia piden que se les nombre. Es provisional: se va con la foto propia.

Último ticket: #794

```gherkin
@id:public-site-794-5
Example: De quién es la foto
  When pulso la cámara de la portada
  Then veo su autor, su licencia y "(retocada)"
  And en el pie ya no sale
```

### Cada idioma tiene su dirección fija (`/es/`, `/en/`, `/ca/`) y la cabecera lleva a ellas

En la cabecera, también en la de la ayuda, las novedades y los textos legales, un botón dice el idioma de la página y abre la lista de los otros dos. Cada uno es un enlace a la misma página en ese idioma. Se abre al pulsar, con el teclado y, en cualquier navegador, al pasar el ratón, siempre debajo del botón. Abierta con el ratón, se cierra al salir del botón y de la lista, salvo que se pulse: entonces se queda hasta pulsar otra vez. Tampoco se cierra mientras el teclado está en uno de sus idiomas. Al tocar en un móvil solo se abre pulsando. Sin scripts también se abre al pulsar y, donde el navegador lo sabe hacer solo, al pasar el ratón.

Último ticket: #834

```gherkin
@id:public-site-435-5
Example: Tres idiomas
  Given la landing en español
  When elijo "Català" en la cabecera
  Then la landing se ve en catalán y la URL cambia a la de ese idioma

@id:public-site-794-3
Example: Cambiar de idioma desde la ayuda
  Given estoy en la ayuda en español
  When pulso "Español" en la cabecera
  Then la lista ofrece solo "English" y "Català"
  When elijo "Català"
  Then veo la misma página en catalán

@id:public-site-794-4
Example: La lista se cierra donde se abrió
  Given he abierto la lista de idiomas pulsando
  When pulso otra vez, pulso fuera, o la tecla Escape
  Then se cierra

@id:public-site-834-1
Example: La lista se abre al pasar el ratón en cualquier navegador
  Given un navegador que no abre listas al pasar el ratón por sí solo, como Firefox
  When paso el ratón por "Español" en la cabecera
  Then veo "English" y "Català", debajo del botón
  When saco el ratón del botón y de la lista
  Then la lista se cierra

@id:public-site-834-2
Example: El clic la deja abierta
  Given la lista de idiomas abierta al pasar el ratón
  When pulso "Español" y saco el ratón
  Then la lista sigue abierta
  And se cierra al pulsar "Español" otra vez

@id:public-site-834-3
Example: Al tocar se abre solo pulsando
  Given un móvil con un navegador que no abre listas al pasar el ratón por sí solo
  When toco "Español" en la cabecera
  Then la lista se abre al levantar el dedo, y sigue abierta
  And se cierra al tocar "Español" otra vez

@id:public-site-834-4
Example: No se cierra con el teclado dentro
  Given la lista de idiomas abierta al pasar el ratón, en un navegador que no lo hace por sí solo
  When llego con el tabulador a uno de sus idiomas y saco el ratón
  Then la lista sigue abierta
  And se cierra cuando el teclado sale de ella
```

### Quien pide reducir el movimiento ve todo el contenido sin animaciones

Para los demás, las secciones se mueven con el scroll. La pantalla del historial sube desde abajo y, al volver hacia arriba, se esconde antes. Con ratón, al pasar por «papeles sueltos» sus letras se desordenan y vuelven a su sitio, una vez por pasada. Sin scripts se lee todo igual.

Último ticket: #794

```gherkin
@id:public-site-435-6
Example: Sin movimiento para quien lo pide
  Given mi dispositivo pide reducir el movimiento
  When abro la landing y bajo hasta el final
  Then nada se mueve y veo todo el contenido

@id:public-site-794-7
Example: Ni las letras ni la pantalla del historial
  Given mi dispositivo pide reducir el movimiento
  When paso el ratón por "papeles sueltos", y bajo y subo por la página
  Then no se mueve nada
```

### El contacto es una dirección de email que se puede copiar

Último ticket: #435

```gherkin
@id:public-site-435-7
Example: Copiar la dirección de contacto
  Given estoy en la landing
  When pulso "Copiar la dirección" en el contacto
  Then se copia la dirección de contacto y el botón dice "Copiada"
```

### La landing solo ocupa `/` y sus direcciones por idioma, y solo enlaza a páginas publicadas; una dirección que no existe responde 404

Último ticket: #439

```gherkin
@id:public-site-435-8
Example: Las rutas de la app siguen siendo de la app
  Given tengo sesión en la empresa "northwind"
  When recargo la página en "/c/northwind"
  Then veo la app en esa página, no la landing

@id:public-site-435-9
Example: Solo enlaces a páginas publicadas
  When recorro los enlaces de la landing
  Then ninguno lleva a una página que no existe
```

### La landing no pregunta por la sesión ni pide nada fuera de worKampo

Último ticket: #435

```gherkin
@id:public-site-435-10
Example: Sin scripts ni fuentes de terceros
  Given abro la landing
  When se carga entera
  Then no hace ninguna petición fuera de nuestro dominio

@id:public-site-435-11
Example: La landing no expone la sesión
  Given tengo sesión
  When abro la landing
  Then su HTML no contiene datos de mi sesión y la landing no llama al API
```

### La ayuda está en `/docs`, en el idioma de la persona (con sesión, el de su cuenta; si no, el que eligió antes de entrar; si no, el del navegador, e inglés en último lugar; una sesión caducada o que no se puede leer cuenta como no tener sesión), y cada idioma tiene su dirección fija (`/es/docs/`, `/en/docs/`, `/ca/docs/`)

Último ticket: #438

```gherkin
@id:public-site-438-1
Example: La portada en mi idioma
  Given que mi idioma es catalán
  When abro "/docs"
  Then veo la portada de la ayuda en catalán, con el contacto de soporte
```

### Toda dirección de ayuda llega a una página de la ayuda: las claves de la app a la guía más cercana (`team/member`, a la de `team`) o, sin ninguna, a la portada (`/docs`), y las del backoffice a la suya (`/docs/bo`); solo se redirige a páginas publicadas, nunca a la dirección pedida

Último ticket: #779

```gherkin
@id:public-site-438-2
Example: Una clave de la app sin guía llega a la portada
  When la app abre "/docs/home/member"
  Then llego a la portada de la ayuda, en mi idioma

@id:public-site-438-3
Example: El backoffice cae en su página
  When el backoffice abre cualquier clave suya
  Then llego a "/docs/bo"

@id:public-site-438-4
Example: Solo claves, nunca una URL de fuera
  When se abre "/docs/" con una clave que es la URL de otro dominio
  Then llego a la portada de la ayuda

@id:public-site-673-2
Example: Una clave sin guía sube
  Given que una pantalla de Estructura no tiene guía propia
  When la app abre su clave
  Then llego a la guía de Estructura

@id:public-site-673-3
Example: Sin guía en toda la clave, la portada
  Given que Inicio aún no tiene guía
  When la app abre "/docs/home/member"
  Then llego a la portada de la ayuda, en mi idioma

@id:public-site-779-2
Example: Un rol en el móvil
  Given que estoy en Roles, en la pestaña de Administrador
  When pulso el «?»
  Then se abre la guía de Roles
```

### La portada y el índice de las guías enseñan solo las publicadas, y «anterior» y «siguiente» las recorren en el orden de la portada

Toda guía la abre el «?» de alguna pantalla, menos la de entrar con una invitación: la página de una invitación no lleva «?», y esa guía se encuentra en la portada o buscando.

Último ticket: #779

```gherkin
@id:public-site-673-4
Example: Solo guías publicadas
  Given que faltan guías por publicar
  When recorro los enlaces de la portada y del índice
  Then ninguno lleva a una guía que no existe

@id:public-site-779-4
Example: Anterior y siguiente
  Given que estoy en una de las guías
  When paso de una a otra con «siguiente»
  Then recorro todas las publicadas, en el orden de la portada, y «anterior» lleva a la de antes
```

### La ayuda se busca desde la portada, al escribir, y desde una guía, que lleva a la portada con lo escrito ya buscado (en un móvil la guía no tiene campo: se busca en la portada)

Los resultados salen en el sitio de los temas: cada tema, con solo sus guías encontradas. Con el campo vacío vuelven todos. Un lector de pantalla oye cuántas guías hay, o que no hay ninguna.

Último ticket: #779

```gherkin
@id:public-site-753-1
Example: Buscar
  Given la portada de la ayuda en español
  When busco una palabra de la guía de Estructura
  Then veo esa guía en los resultados, en español

@id:public-site-753-2
Example: Buscar desde una guía
  Given que estoy leyendo la guía de Estructura
  When busco una palabra en el campo de la guía
  Then llego a la portada con los resultados de esa palabra

@id:public-site-779-3
Example: Quien recibe una invitación
  Given la portada de la ayuda en español
  When busco "invitación"
  Then sale la guía de entrar con una invitación
```

### Se busca en el título y el texto de las guías publicadas en el idioma de la página, nunca en otro, y una guía sale solo si tiene todas las palabras escritas; las tildes y las mayúsculas dan igual

Vale el principio de una palabra, y su singular o su plural («almacenes» encuentra «almacén»), pero no otra que solo empieza parecido («pulso» no encuentra «pulsa»). Sin resultados, o si no se ha podido buscar, lo dice y quedan a mano los temas y el contacto de soporte.

Último ticket: #753

```gherkin
@id:public-site-753-3
Example: Sin resultados
  Given la portada de la ayuda
  When busco una palabra que no está en ninguna guía
  Then veo que no hay resultados, los temas y el contacto de soporte

@id:public-site-753-4
Example: Cada idioma, lo suyo
  Given la portada de la ayuda en catalán
  When busco una palabra que solo está en la guía en español
  Then no sale ningún resultado
```

### El «?» de la app abre la guía de la pantalla en otra pestaña, en mi idioma, y el de un panel, su apartado

Último ticket: #779

```gherkin
@id:public-site-438-5
Example: El «?» lleva a la ayuda
  Given que estoy en Estructura
  When pulso el «?» junto al título
  Then se abre en otra pestaña la ayuda, en mi idioma

@id:public-site-673-1
Example: La guía de la pantalla
  Given que estoy en Estructura
  When pulso el «?» junto al título
  Then se abre en otra pestaña la guía de Estructura, en mi idioma

@id:public-site-779-1
Example: Equipo e Historial, en catalán
  Given que estoy en Equipo o en Historial, con la app en catalán
  When pulso el «?» junto al título
  Then se abre su guía en catalán
```

### La ayuda sigue el tema de la app (el elegido en ella; sin elección, el del sistema), desde el primer pintado y sin selector de tema

Último ticket: #438

```gherkin
@id:public-site-438-6
Example: En oscuro, como la app
  Given que en la app elegí el tema oscuro
  When abro la ayuda
  Then se ve oscura desde el primer pintado, sin destello claro
```

### La landing enlaza a la ayuda en su idioma, y la cabecera de la ayuda vuelve a la landing

Último ticket: #438

```gherkin
@id:public-site-438-7
Example: De la landing a la ayuda y vuelta
  Given la landing en catalán
  When pulso "Ajuda" en la cabecera
  Then veo la portada de la ayuda en catalán
  And el logo de su cabecera vuelve a la landing
```

### Las novedades están en `/docs/changelog`, por fecha y de la más nueva a la más antigua, en el idioma de la persona como la ayuda, y se siguen por RSS

Cada idioma tiene su dirección fija (`/es/docs/changelog/`) y su RSS, con las mismas entradas que su página. Cada entrada tiene su enlace, que se puede copiar. Una entrada está en los tres idiomas o la web no se construye. Llevan a la página la cabecera y el pie de la landing y de la ayuda, y «Novedades» en «Sobre worKampo».

Último ticket: #439

```gherkin
@id:public-site-439-1
Example: Las novedades por fecha
  When abro "/docs/changelog"
  Then veo las entradas de la más nueva a la más antigua, cada una con su fecha

@id:public-site-439-2
Example: Desde la app
  Given que estoy en la app
  When abro "Novedades" en "Sobre worKampo"
  Then se abre en otra pestaña la página de novedades en mi idioma

@id:public-site-439-3
Example: RSS
  When pido el feed de novedades
  Then recibo un RSS válido con las mismas entradas que la página
```

### Una entrada de prueba se ve en local y en staging, nunca en producción; sin ninguna publicada, producción no tiene página de novedades ni RSS, y nada enlaza a ellas

Mientras tanto, «Novedades» sale apagada en «Sobre worKampo», con «Próximamente», y su dirección lleva a la portada de la ayuda.

Último ticket: #439

```gherkin
@id:public-site-439-4
Example: Lo que es de prueba no llega a producción
  Given que solo hay entradas con "draft: true"
  When se construye la web para producción
  Then ni la página ni el RSS se publican
  And la landing, la ayuda y "Sobre worKampo" no enlazan a las novedades
```

### Los textos legales están en `/legal/…`, en el idioma de la persona, cada uno con su estado, su índice y la lista de los demás

Son seis: privacidad, términos, cookies, aviso legal, encargo del tratamiento y subencargados. Cada idioma tiene su dirección fija (`/es/legal/terms/`). Un texto tiene la misma versión y la misma fecha en los tres idiomas, o la web no se construye: nadie acepta algo distinto por leerlo en otro idioma. Al final dice qué versiones hubo antes; solo los términos y la privacidad, que son los que se aceptan al entrar, dicen también que un cambio importante se vuelve a aceptar. El buscador de la ayuda no los encuentra.

Último ticket: #672

```gherkin
@id:public-site-672-1
Example: Un texto con su índice
  When abro "/legal/terms"
  Then veo la lista de los seis textos, con "Términos de uso" marcado
  And veo que está en vigor, su fecha, su versión y el contacto
  And "En este documento" lleva a cada apartado

@id:public-site-672-2
Example: Cambiar de texto en el móvil
  Given que leo los términos en catalán en el móvil
  When elijo "Política de privacitat" en el selector
  Then veo la política de privacidad en catalán

@id:public-site-672-3
Example: El enlace de un apartado
  Given que leo los términos
  When pulso el icono de enlace de "Uso aceptable"
  Then se copia la dirección de la página con ese apartado
```

### Un texto legal de prueba se ve en local y en staging, nunca en producción, y solo se enlaza al que está publicado

Se mira texto a texto. Enlazan a ellos el pie de la landing, el de la ayuda y el de los propios legales; los términos y la privacidad, también el pie de las pantallas de entrada y «Sobre worKampo». Mientras uno no está publicado, su nombre sale sin enlace en el pie de la entrada, y apagado, con «Próximamente», en «Sobre worKampo».

Último ticket: #672

```gherkin
@id:public-site-672-4
Example: Lo que es de prueba no se publica ni se enlaza
  Given que los seis textos tienen "draft: true"
  When se construye la web para producción
  Then no se publica ninguno
  And ni la web ni la app enlazan a ellos
```

## Terms

- [landing](../../../docs/glossary.md#landing)
- [company](../../../docs/glossary.md#company)
- [slug](../../../docs/glossary.md#slug)

## Out of scope

- Configuración de la empresa y quién puede editar la página: `companies`.
- Límites de plan sobre la landing: `billing`.
- El contenido de la ayuda (portada y guías), el de las novedades y los textos legales: contenido de producto, fuera de las specs.
