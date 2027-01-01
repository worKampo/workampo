# Los textos legales

## Purpose

Los textos legales de worKampo, como los términos y la privacidad: dónde se leen y cuándo se publican.

Los lee quien va a entrar en worKampo y quien ya lo usa, sin necesidad de cuenta.

Antes de leer las reglas:

- Cada texto tiene su **versión** y su fecha, las mismas en español, inglés y catalán.
- Un texto **de prueba** es el que aún no está listo para publicarse.

Dónde se aceptan al entrar está en [acceso](../access/sign-in.md), y el pie de la web, en [la web](landing.md).

## Rules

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

- [landing](../../../../docs/glossary.md#landing)

## Out of scope

- Lo que dicen los textos: contenido de producto, fuera de las specs.
