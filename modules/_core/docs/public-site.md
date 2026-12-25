# Public site

## Purpose

La web pública: la de worKampo en `/` y la landing de cada empresa (secciones, publicación, SEO y el contenido que escribe la propia empresa). Sustituye al antiguo `landings` ([ADR-0092](../../../docs/adr/0092-ticket-cycle-branches-and-flow-by-size.md), [ADR-0004](../../../docs/adr/0004-landings-rendered-in-the-worker.md)).

## Rules

```gherkin
@issue(#435)
Rule: La web de worKampo está en `/`, en el idioma del navegador (inglés si no es español, inglés ni catalán), y lleva a entrar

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

@issue(#435)
Rule: La landing es siempre oscura; solo las capturas de la app siguen el tema del sistema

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

@issue(#435)
Rule: Cada idioma tiene su dirección fija (`/es/`, `/en/`, `/ca/`) y la cabecera lleva a ellas

  @id:public-site-435-5
  Example: Tres idiomas
    Given la landing en español
    When elijo "Català" en la cabecera
    Then la landing se ve en catalán y la URL cambia a la de ese idioma

@issue(#435)
Rule: Quien pide reducir el movimiento ve todo el contenido sin animaciones

  @id:public-site-435-6
  Example: Sin movimiento para quien lo pide
    Given mi dispositivo pide reducir el movimiento
    When abro la landing y bajo hasta el final
    Then nada se mueve y veo todo el contenido

@issue(#435)
Rule: El contacto es una dirección de email que se puede copiar

  @id:public-site-435-7
  Example: Copiar la dirección de contacto
    Given estoy en la landing
    When pulso "Copiar la dirección" en el contacto
    Then se copia la dirección de contacto y el botón dice "Copiada"

@issue(#435)
Rule: La landing solo ocupa `/` y sus direcciones por idioma, y solo enlaza a páginas publicadas; una dirección que no existe responde 404

  @id:public-site-435-8
  Example: Las rutas de la app siguen siendo de la app
    Given tengo sesión en la empresa "northwind"
    When recargo la página en "/c/northwind"
    Then veo la app en esa página, no la landing

  @id:public-site-435-9
  Example: Solo enlaces a páginas publicadas
    Given la ayuda, las novedades y los legales no están publicados
    When recorro los enlaces de la landing
    Then ninguno lleva a una página que no existe

@issue(#435)
Rule: La landing no pregunta por la sesión ni pide nada fuera de worKampo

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

La landing de cada empresa no tiene reglas todavía: las primeras llegan con el PRD #12 «Company public site».

## Terms

- [landing](../../../docs/glossary.md#landing)
- [company](../../../docs/glossary.md#company)
- [slug](../../../docs/glossary.md#slug)

## Out of scope

- Ajustes de la empresa y quién puede editar la página: `companies`.
- Límites de plan sobre la landing: `billing`.
- Ayuda y legal de la plataforma: contenido de producto, fuera de las specs.
