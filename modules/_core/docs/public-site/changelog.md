# Las novedades

## Purpose

La página que cuenta los cambios de worKampo que se notan al usarlo, por fecha.

La lee quien usa worKampo, desde la app o desde la web, y quien quiere seguirla con un lector de RSS.

Antes de leer las reglas:

- Cada cambio es una **entrada**, con su fecha y su enlace.
- El **RSS** es una dirección que un lector de noticias mira para avisar de cada entrada nueva.
- Comparte cabecera, pie e idiomas con [la ayuda](help.md).

«Sobre worKampo», desde donde se abre, está en [las páginas](../companies/pages.md).

## Rules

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

- [landing](../../../../docs/glossary.md#landing)

## Out of scope

- El contenido de las entradas: contenido de producto, fuera de las specs.
