# La ayuda

## Purpose

La ayuda de worKampo: su portada, sus guías, su búsqueda y cómo se llega a ellas desde la app.

La usa quien ya trabaja con worKampo y quien acaba de recibir una invitación. Se lee sin entrar en la app.

Antes de leer las reglas:

- Una **guía** explica una pantalla de la app.
- La ayuda se abre desde la app con el «?» que hay junto a los títulos, que lleva a la guía de la pantalla en la que estás.
- La **clave** de una pantalla es el final de su dirección, y es el nombre con el que se busca su guía.
- Está en español, inglés y catalán, y cada idioma tiene su propia dirección.

Cómo se ve el «?» dentro de la app está en [las páginas](../companies/pages.md), y la web que enlaza a la ayuda, en [la web](landing.md).

## Rules

### La ayuda está en `/docs`, en el idioma de la persona (con sesión, el de su cuenta; si no, el que eligió antes de entrar; si no, el del navegador, e inglés en último lugar; una sesión caducada o que no se puede leer cuenta como no tener sesión), y cada idioma tiene su dirección fija (`/es/docs/`, `/en/docs/`, `/ca/docs/`)

Así la ve quien la abre por su cuenta. Desde la app se abre en el idioma que la app muestra, que va en la dirección (`?lang=ca`) y manda sobre los demás. Uno que no tenemos, o mal escrito, se ignora. Abrirla no cambia el idioma de la cuenta ni guarda nada.

Último ticket: #841

```gherkin
@id:public-site-438-1
Example: La portada en mi idioma
  Given que mi idioma es catalán
  When abro "/docs"
  Then veo la portada de la ayuda en catalán, con el contacto de soporte

@id:public-site-841-3
Example: Abrir la ayuda por mi cuenta
  Given que no he elegido idioma y mi navegador está en inglés
  When abro "/docs" escribiendo la dirección
  Then la veo en inglés, aunque mi empresa tenga otro por defecto

@id:public-site-841-4
Example: Un idioma que no existe
  When alguien abre la ayuda con un idioma que no tenemos en la dirección
  Then la ve como si no lo llevara
```

### Toda dirección de ayuda llega a una página de la ayuda: las claves de la app a la guía más cercana (`team/member`, a la de `team`) o, sin ninguna, a la portada (`/docs`), y las del backoffice a la suya (`/docs/bo`); solo se redirige a páginas publicadas, nunca a la dirección pedida, y se conserva el idioma que llevaba

Último ticket: #841

```gherkin
@id:public-site-438-2
Example: Una clave de la app sin guía llega a la portada
  When la app abre "/docs/companies"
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
  Given que el selector de empresas aún no tiene guía
  When la app abre "/docs/companies/new"
  Then llego a la portada de la ayuda, en mi idioma

@id:public-site-779-2
Example: Un rol en el móvil
  Given que estoy en Roles, en la pestaña de Administrador
  When pulso el «?»
  Then se abre la guía de Roles

@id:public-site-841-2
Example: Un panel sin guía propia
  Given que veo la app en catalán y mi navegador está en inglés
  When pulso el «?» de un panel cuya dirección lleva a la guía más cercana
  Then esa guía se abre en catalán
```

### La portada y el índice de las guías enseñan solo las publicadas, y «anterior» y «siguiente» las recorren en el orden de la portada

Toda guía la abre el «?» de alguna pantalla, menos la de entrar con una invitación: la página de una invitación no lleva «?», y esa guía se encuentra en la portada o buscando.

Último ticket: #835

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

@id:public-site-835-4
Example: Alrededor de Configuración
  Given que estoy en la guía de Configuración
  Then la anterior es la de Estructura y la siguiente, la de Historial
```

### La ayuda se busca desde la portada, al escribir, y desde una guía, que lleva a la portada con lo escrito ya buscado (en un móvil la guía no tiene campo: se busca en la portada)

Los resultados salen en el sitio de los temas: cada tema, con solo sus guías encontradas. Con el campo vacío vuelven todos. Un lector de pantalla oye cuántas guías hay, o que no hay ninguna.

Último ticket: #835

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

@id:public-site-835-3
Example: Quien acaba de crear una empresa
  Given la portada de la ayuda en español
  When busco "primeros pasos"
  Then sale la guía de los primeros pasos de tu empresa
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

### El «?» de la app abre la guía de la pantalla en otra pestaña, en el idioma que muestra la app, y el de un panel, su apartado

Da igual si ese idioma viene de la cuenta, de la empresa o del navegador. «Ayuda» y «Novedades», en «Sobre worKampo», hacen lo mismo.

El del inicio de una empresa abre la de sus primeros pasos. El de Mi cuenta abre la misma dentro de una empresa y sin ninguna.

Último ticket: #841

```gherkin
@id:public-site-841-1
Example: La ayuda, en el idioma de la empresa
  Given que no he elegido idioma en mi cuenta y mi navegador está en inglés
  And mi empresa tiene el español por defecto
  When pulso el «?» de Configuración
  Then se abre la guía de Configuración en español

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

@id:public-site-835-1
Example: Configuración, en catalán
  Given que estoy en Configuración de Empresa, con la app en catalán
  When pulso el «?» junto al título
  Then se abre la guía de Configuración en catalán

@id:public-site-835-2
Example: Mi cuenta sin ninguna empresa
  Given que no estoy en ninguna empresa y abro Mi cuenta
  When pulso el «?» junto al título
  Then se abre la guía de Mi cuenta

@id:public-site-835-5
Example: El inicio de una empresa
  Given que estoy en el inicio de una empresa
  When pulso el «?» junto al saludo
  Then se abre la guía de los primeros pasos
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

## Terms

- [landing](../../../../docs/glossary.md#landing)
- [company](../../../../docs/glossary.md#company)

## Out of scope

- El contenido de la portada y de las guías: contenido de producto, fuera de las specs.
