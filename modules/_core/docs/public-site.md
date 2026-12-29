# Public site

## Purpose

Lo que se puede ver de worKampo sin entrar en la app: su web, que explica qué es y lleva a entrar, su ayuda y sus novedades. También será el sitio de la página pública de cada empresa, con el contenido que ella escriba, que aún no existe.

Lo usa quien está conociendo worKampo, y quien ya lo usa y busca ayuda.

Antes de leer las reglas:

- Una **landing** es una página de presentación. Hoy solo hay una, la de worKampo.
- La web y la ayuda están en español, inglés y catalán, y cada idioma tiene su propia dirección.
- La ayuda se abre desde la app con el «?» que hay junto a los títulos. Una **guía** explica una pantalla, y el «?» lleva a la de la pantalla en la que estás.

Cómo se ve el «?» dentro de la app está en [las páginas](companies/pages.md), y las pantallas para entrar, en [acceso](access.md).

## Rules

La landing de cada empresa no tiene reglas todavía: las primeras llegan con el PRD #12 «Company public site».

### La web de worKampo está en `/`, en el idioma del navegador (inglés si no es español, inglés ni catalán), y lleva a entrar

Último ticket: #435

```gherkin
@id:public-site-435-1
Example: La landing en la raíz
  Given no tengo sesión y mi navegador pide español
  When abro "/"
  Then veo "Tu ganado al día, sin papeles sueltos"
  And "Entrar" en la cabecera y "Crear mi empresa" en la portada

@id:public-site-435-2
Example: Con sesión, "Entrar" lleva dentro
  Given tengo sesión
  When pulso "Entrar" en la landing
  Then llego a mi empresa sin volver a entrar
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

### Cada idioma tiene su dirección fija (`/es/`, `/en/`, `/ca/`) y la cabecera lleva a ellas

Último ticket: #435

```gherkin
@id:public-site-435-5
Example: Tres idiomas
  Given la landing en español
  When elijo "Català" en la cabecera
  Then la landing se ve en catalán y la URL cambia a la de ese idioma
```

### Quien pide reducir el movimiento ve todo el contenido sin animaciones

Último ticket: #435

```gherkin
@id:public-site-435-6
Example: Sin movimiento para quien lo pide
  Given mi dispositivo pide reducir el movimiento
  When abro la landing y bajo hasta el final
  Then nada se mueve y veo todo el contenido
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
  Given los legales no están publicados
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

Último ticket: #673

```gherkin
@id:public-site-438-2
Example: Una clave de la app sin guía llega a la portada
  When la app abre "/docs/team/member"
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
  Given que Equipo aún no tiene guía
  When la app abre "/docs/team/member"
  Then llego a la portada de la ayuda, en mi idioma
```

### La portada y el índice de las guías enseñan solo las publicadas

Último ticket: #673

```gherkin
@id:public-site-673-4
Example: Solo guías publicadas
  Given que solo está publicada la guía de Estructura
  When recorro los enlaces de la portada y del índice
  Then ninguno lleva a una guía que no existe
```

### La ayuda se busca desde la portada, al escribir, y desde una guía, que lleva a la portada con lo escrito ya buscado (en un móvil la guía no tiene campo: se busca en la portada)

Los resultados salen en el sitio de los temas: cada tema, con solo sus guías encontradas. Con el campo vacío vuelven todos. Un lector de pantalla oye cuántas guías hay, o que no hay ninguna.

Último ticket: #753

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

### El «?» de la app abre la guía de la pantalla en otra pestaña, en mi idioma

Último ticket: #673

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

## Terms

- [landing](../../../docs/glossary.md#landing)
- [company](../../../docs/glossary.md#company)
- [slug](../../../docs/glossary.md#slug)

## Out of scope

- Ajustes de la empresa y quién puede editar la página: `companies`.
- Límites de plan sobre la landing: `billing`.
- El contenido de la ayuda (portada y guías), el de las novedades y los textos legales: contenido de producto, fuera de las specs.
