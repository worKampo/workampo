# La web

## Purpose

La web de worKampo: la página que explica qué es y lleva a entrar.

La usa quien está conociendo worKampo, sin cuenta todavía, y quien ya la tiene y entra desde ahí.

Antes de leer las reglas:

- Una **landing** es una página de presentación. Hoy solo hay una, la de worKampo.
- Está en español, inglés y catalán, y cada idioma tiene su propia dirección.

La ayuda está en [la ayuda](help.md), y las pantallas para entrar, en [acceso](../access/sign-in.md).

## Rules

### La web de worKampo está en `/`, en el idioma del navegador (inglés si no es español, inglés ni catalán), y lleva a entrar

Todos los enlaces de la web que llevan a la entrada, los de entrar y los de «Empieza gratis», le pasan el idioma de la página: [cómo lo usa la entrada](../access/sign-in.md). En inglés el de entrar dice «Open app», porque con la sesión abierta lleva directo dentro. Quien prefiere hablar antes tiene «¿Hablamos?» en la portada.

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

## Terms

- [landing](../../../../docs/glossary.md#landing)
- [company](../../../../docs/glossary.md#company)
- [slug](../../../../docs/glossary.md#slug)

## Out of scope

- Configuración de la empresa y quién puede editar su página: [`companies`](../companies/README.md).
- Límites de plan sobre la landing: [`billing`](../billing.md).
