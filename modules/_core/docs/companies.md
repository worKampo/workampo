# Companies

## Purpose

El ciclo de vida de la empresa y todo lo que la compone: slug, ajustes, miembros y roles, invitaciones, propiedad y borrado. Una empresa es un tenant ([ADR-0092](../../../docs/adr/0092-ticket-cycle-branches-and-flow-by-size.md), [vision](../../../docs/product/vision.md)).

## Rules

```gherkin
@issue(#90)
Rule: Quien tiene sesión crea una empresa y entra en ella como propietario y contacto principal

  @id:companies-90-1
  Example: Crear la primera empresa lleva a su página de inicio
    Given tengo sesión y no pertenezco a ninguna empresa
    When pulso "Crear empresa", escribo el nombre "Northwind Logistics" y pulso "Crear empresa"
    Then se crea la empresa con la dirección /c/northwind-logistics
    And soy su propietario y su contacto principal
    And llego a /c/northwind-logistics y veo "Bienvenido a Northwind Logistics"

@issue(#90)
Rule: La URL de la empresa se propone desde el nombre y tiene que ser válida, no reservada y libre

  @id:companies-90-2
  Example: La URL se propone desde el nombre, sin acentos
    Given estoy en el formulario de crear empresa
    When escribo el nombre "Clínica Norte"
    Then la URL propuesta es "clinica-norte"
    And veo "Disponible"

  @id:companies-90-3
  Example: Una URL que ya tiene otra empresa no está disponible
    Given existe una empresa con el slug "clinica-norte"
    When escribo el slug "clinica-norte"
    Then veo "No disponible"
    And no puedo crear la empresa

  @id:companies-90-4
  Example: Una URL reservada no se puede usar
    Given estoy en el formulario de crear empresa
    When escribo el slug "api"
    Then veo que es un nombre reservado
    And no puedo crear la empresa

  @id:companies-90-5
  Scenario Outline: Una URL con un formato no válido se rechaza
    Given estoy en el formulario de crear empresa
    When escribo el slug "<slug>"
    Then veo que el formato no es válido

    Examples:
      | slug        |
      | ab          |
      | mi--empresa |
      | -norte      |
      | norte-stg   |

@issue(#166)
Rule: El formulario de crear empresa explica qué es una empresa, guía la URL y anuncia lo que pasa

  @id:companies-166-1
  Example: Sin empresa veo qué es una empresa encima del formulario
    Given entro sin ninguna empresa
    Then veo, encima del formulario, qué es una empresa y que seré su propietario

  @id:companies-166-3
  Example: Una URL libre se muestra disponible como estado positivo
    Given la URL está libre
    Then "Disponible" se muestra en verde, como estado positivo

  @id:companies-166-4
  Example: Mientras se crea, el botón conserva el foco y anuncia que trabaja
    Given pulso "Crear empresa"
    Then el botón conserva el foco y anuncia "Creando…" hasta que termina

  @id:companies-166-5
  Example: Un fallo general del servidor sale en un aviso negativo encima del formulario
    Given el servidor rechaza la creación por un fallo general, no porque la URL esté ocupada
    Then el error se muestra en un aviso negativo encima del formulario, con role alert

@issue(#328)
Rule: El campo de la URL lleva solo el slug y debajo muestra la dirección completa de la app de la empresa

  @id:companies-328-1
  Example: El campo de la URL no lleva prefijo
    Given abro Crear empresa
    Then el campo de la URL no tiene ningún prefijo delante
    And escribo en él solo el slug

  @id:companies-328-2
  Example: Debajo veo la dirección completa mientras escribo
    Given escribo "northwind" en el campo de la URL
    Then debajo veo la dirección completa de la app de la empresa, con "northwind" en negrita
    When cambio el slug a "northwind-sur"
    Then la dirección de debajo cambia a la vez, con "northwind-sur" en negrita

  @id:companies-328-3
  Example: La ayuda y el estado siguen como hasta ahora
    Given escribo una URL libre
    Then veo la ayuda "Minúsculas, números y guiones; algunos nombres están reservados"
    And "Disponible" se muestra en verde, como estado positivo

  @id:companies-328-4
  Example: El idioma por defecto se elige con el selector de idioma común
    Given abro Crear empresa con la app en español
    Then el idioma por defecto es el control segmentado EN · ES · CA con ES marcado
    When elijo CA
    Then la empresa se crea con el catalán como idioma por defecto

@issue(#90)
Rule: El formulario pide solo el nombre, la URL, el idioma por defecto y, si falta, el nombre de la persona

  @id:companies-90-6
  Example: No hay casilla de términos
    Given estoy en el formulario de crear empresa
    Then no hay ninguna casilla de aceptación de términos

  @id:companies-90-7
  Example: El idioma elegido queda como idioma por defecto de la empresa
    Given elijo "Español" como idioma por defecto
    When creo la empresa
    Then la empresa tiene "es" como idioma por defecto

  @id:companies-90-8
  Example: Una cuenta sin nombre lo da al crear la empresa
    Given mi cuenta no tiene nombre
    When abro el formulario de crear empresa
    Then veo el campo "Tu nombre"
    And si escribo "Ana" y creo la empresa, mi cuenta guarda el nombre "Ana"

  @id:companies-90-9
  Example: Una cuenta con nombre no lo vuelve a dar
    Given mi cuenta ya tiene nombre
    When abro el formulario de crear empresa
    Then no veo el campo "Tu nombre"

@issue(#90)
Rule: Una empresa se crea una sola vez, aunque se envíe a la vez o se repita la petición

  @id:companies-90-10
  Example: Dos personas que piden a la vez la misma URL crean una sola empresa
    Given dos personas envían a la vez una empresa con el slug "sol"
    Then solo se crea una
    And la otra ve "No disponible"

  @id:companies-90-11
  Example: Repetir la misma petición completa una empresa a medias una sola vez
    Given la empresa quedó registrada pero su parte en el shard no llegó a escribirse
    When vuelvo a enviar el formulario con la misma petición
    Then la empresa queda completa una sola vez
    And entro en ella como propietario

@issue(#161)
Rule: Una empresa a medias se completa cuando quien la creó la abre, aunque ya no tenga la misma petición

  @id:companies-161-1
  Example: Abrir una empresa a medias la completa para quien la creó
    Given creé la empresa "sol" en inglés pero su parte en el shard no llegó a escribirse
    And ya no tengo la misma petición, porque recargué la página
    When abro /c/sol
    Then entro en ella como propietario, con el inglés como idioma de la empresa

@issue(#93)
Rule: Solo sus miembros entran en una empresa, y para el resto es como si no existiera

  @id:companies-90-12
  Example: La empresa de otros se ve igual que una que no existe
    Given soy miembro solo de "northwind"
    When abro /c/sol-bakery
    Then veo la página "Página no encontrada" con «Ir al inicio», la misma que para una empresa que no existe
    And no veo el nombre ni la dirección de "sol-bakery"
    And /api/t/sol-bakery/ me responde 404, lo mismo que para una empresa que no existe

  @id:companies-90-13
  Example: Sin sesión, la página de una empresa lleva a entrar
    Given no tengo sesión
    When abro /c/northwind
    Then vuelvo a /login

@issue(#447)
Rule: Al entrar llego a mi única empresa, al selector si tengo varias o a crear una si no tengo ninguna

  @id:companies-91-1
  Example: Con una sola empresa llego a ella
    Given pertenezco solo a "northwind"
    When entro
    Then llego a /c/northwind

  @id:companies-91-2
  Example: Con varias empresas veo el selector, por orden alfabético y con mi rol en cada una
    Given pertenezco a "northwind", "sol-bakery" y "clinica-norte"
    When entro
    Then veo el selector con las tres empresas por orden alfabético, cada una con su nombre, mi rol en ella y su dirección

  @id:companies-91-3
  Example: Sin ninguna empresa llego a crear una
    Given no pertenezco a ninguna empresa
    When entro
    Then llego al formulario de crear empresa

@issue(#447)
Rule: En el selector elijo una de mis empresas o creo otra, y solo cuentan mis membresías activas

  @id:companies-91-4
  Example: Elegir una empresa lleva a ella
    Given estoy en el selector
    When elijo "Sol Bakery"
    Then llego a /c/sol-bakery

  @id:companies-91-5
  Example: Desde el selector creo otra empresa con el enlace del pie y puedo volver
    Given estoy en el selector
    When pulso el enlace "Crear otra empresa", al pie de la lista
    Then llego al formulario de crear empresa
    And "Volver a mis empresas" me devuelve al selector

  @id:companies-91-6
  Example: Una membresía suspendida no aparece ni abre la empresa
    Given mi membresía en "sol-bakery" está suspendida
    When entro
    Then "sol-bakery" no aparece en el selector
    And /c/sol-bakery me responde 404

@issue(#394)
Rule: Mis empresas sigue el contrato de los listados de la API: búsqueda, orden, filtros y la respuesta con total y recuentos

  @id:companies-394-1
  Example: Busco entre mis empresas por su nombre
    Given pertenezco a "Clínica Norte", "Northwind" y "Sol Bakery"
    When pido mis empresas con la búsqueda «nor»
    Then recibo "Clínica Norte" y "Northwind", en ese orden, con total 2

  @id:companies-394-2
  Example: Ordeno mis empresas por nombre al revés
    Given pertenezco a "Clínica Norte", "Northwind" y "Sol Bakery"
    When pido mis empresas ordenadas por nombre al revés
    Then las recibo como "Sol Bakery", "Northwind", "Clínica Norte"

  @id:companies-394-3
  Example: Sin orden, o con el orden vacío (igual que sin él), va el orden por defecto
    Given pertenezco a tres empresas, dos con el mismo nombre
    When pido mis empresas sin orden, o con el orden vacío
    Then las recibo por nombre y, a igual nombre, por id

  @id:companies-394-4
  Example: Lo que la lista no conoce es un 400
    When pido mis empresas con un orden desconocido, un filtro que la lista no tiene o una búsqueda de más de 100 caracteres
    Then recibo 400 companies.invalid_request
    And indicar otro usuario sigue sin cambiar nada, porque no es una opción de la lista y se ignora

  @id:companies-394-5
  Example: La respuesta lleva items, total y counts
    When pido mis empresas
    Then la respuesta es { items, total, counts }
    And counts es {} porque mis empresas no tiene grupos de filtro

  @id:companies-394-6
  Example: La web y la API usan los mismos valores por defecto
    When la web pide mis empresas
    Then envía los valores resueltos: page=1&pageSize=100&sort=name
    And la API sin parámetros responde lo mismo que con page=1&pageSize=50&sort=name

@issue(#435)
Rule: El inicio lleva a donde lleva entrar, y sin sesión a /login

  @id:companies-91-7
  Example: Con sesión, el inicio lleva al mismo destino que entrar
    Given tengo sesión
    When abro /home
    Then llego a donde me lleva tener una empresa, varias o ninguna

  @id:companies-91-8
  Example: Sin sesión, el inicio lleva a /login
    Given no tengo sesión
    When abro /home
    Then llego a /login

@issue(#446)
Rule: Dentro de una empresa, el menú muestra la empresa sola, mi rol en su tooltip y solo lo que ya existe

  @id:companies-92-1
  Example: El inicio muestra el menú con la empresa sola e «Inicio» arriba como página actual
    Given soy propietario de "Northwind Logistics" y uso un escritorio
    When abro /c/northwind
    Then veo el menú lateral con "Northwind Logistics" sin mi rol debajo
    And un tooltip sobre el nombre dice "Northwind Logistics · Propietario"
    And arriba veo la opción "Inicio" marcada como actual
    And veo "Bienvenido a Northwind Logistics"

  @id:companies-92-2
  Example: El menú no muestra lo que aún no existe
    Given abro el inicio de mi empresa
    Then no veo notificaciones, búsqueda, "Página pública", "Ajustes", uso del plan, prueba ni "Ayuda"

  @id:companies-92-3
  Example: «Tus direcciones» muestra solo la dirección de la app
    Given abro el inicio de mi empresa
    Then la tarjeta "Tus direcciones" muestra la dirección de la app de la empresa
    And no muestra la de la página pública

@issue(#447)
Rule: Desde el menú cambio de empresa y cierro sesión

  @id:companies-92-4
  Example: El botón de la empresa abre el desplegable para elegir otra
    Given estoy en el inicio de "northwind"
    When pulso el botón de la empresa y elijo "Sol Bakery" en el desplegable
    Then llego a /c/sol-bakery sin pasar por el selector

  @id:companies-92-5
  Example: Cerrar sesión desde el menú de usuario
    Given estoy dentro de una empresa
    When abro mi menú de usuario y pulso "Cerrar sesión"
    Then mi sesión queda revocada y llego a /login

@issue(#447)
Rule: Cambio de empresa con un desplegable sobre su nombre, que da mi rol en cada empresa y no ofrece crear una; fuera del menú lateral, mi rol sale en «Elige una empresa» y en el menú de mi cuenta

  @id:companies-447-1
  Example: Cambiar de empresa desde el menú
    Given que estoy en Equipo de Northwind Logistics
    When pulso el nombre de la empresa y elijo «Clínica Norte»
    Then veo el Inicio de Clínica Norte
    And el menú dice «Clínica Norte»

  @id:companies-447-2
  Example: Mi rol en cada empresa
    When abro el desplegable de empresas
    Then cada empresa enseña mi rol en ella
    And la actual lleva ✓
    And no ofrece crear una empresa

  @id:companies-447-3
  Example: Después del login sigue la página
    Given que estoy en dos empresas
    When entro
    Then veo «Elige una empresa» con mi rol en cada una
    And «Crear otra empresa» es un enlace al pie, no un botón principal

  @id:companies-447-4
  Example: Mi rol es el de la empresa entera, y sin él la empresa sale con su nombre solo
    Given que en «Beta» solo tengo un rol en un área por debajo de la empresa
    And que en «Alfa» soy Lector de la empresa y Propietario de un área
    When abro el desplegable de empresas
    Then «Alfa» enseña Lector
    And «Beta» sale con su nombre y sin rol

@issue(#446)
Rule: El menú se adapta al dispositivo y se maneja con teclado

  @id:companies-92-6
  Example: En el móvil el menú lateral se abre sobre la página y se cierra con Esc
    Given uso un móvil
    When pulso el botón de menú
    Then el menú lateral se abre sobre la página con «Inicio» en la fila de arriba
    And al pulsar Esc se cierra y el foco vuelve al botón de menú

  @id:companies-92-7
  Example: En el escritorio el menú se suelta a una barra de iconos
    Given uso un escritorio
    When suelto el menú lateral con «Soltar menú lateral»
    Then queda una barra de iconos y cada uno conserva su nombre

  @id:companies-196-1
  Example: En el escritorio el menú soltado se despliega al pasar el ratón y se puede fijar
    Given estoy en escritorio con el menú soltado
    When paso el ratón por la barra de iconos
    Then la barra se despliega sobre la página sin moverla
    And veo el botón «Fijar menú lateral»
    When lo pulso
    Then el menú queda fijo, empuja la página y su botón pasa a ser «Soltar menú lateral»

  @id:companies-196-2
  Example: En el móvil el menú lateral tiene la empresa, Inicio, la navegación y mi usuario abajo
    Given estoy en el móvil
    When abro el menú
    Then veo la empresa, «Inicio» en la fila de arriba, la navegación y mi usuario abajo
    And la topbar solo tiene el botón de menú y la empresa

  @id:companies-196-3
  Example: En el escritorio el menú se recorre con Tab de arriba abajo
    Given estoy en escritorio con el menú fijo
    When recorro el menú con Tab
    Then el orden es empresa, «Soltar menú lateral», «Inicio», «Sobre worKampo», la lista y usuario

@issue(#92)
Rule: Los nombres del menú se leen siempre completos

  @id:companies-92-8
  Example: Una cuenta sin nombre se muestra con su email
    Given mi cuenta no tiene nombre
    Then el botón de usuario muestra mi email

  @id:companies-92-9
  Example: Un nombre de empresa largo se corta y se lee entero en un tooltip
    Given el nombre de la empresa tiene 80 caracteres
    Then el menú lo corta con puntos suspensivos y muestra el nombre completo en un tooltip

@issue(#92)
Rule: La app se puede usar con teclado y lector de pantalla desde que carga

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

@issue(#446)
Rule: «Sobre worKampo» dice qué versión de la web tiene cargada el navegador, fuera del menú de usuario, que es solo de la cuenta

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

@issue(#410)
Rule: Arriba del menú van Inicio y las herramientas, y Empresa solo sale a quien tiene algo dentro

  @id:companies-446-1
  Example: La fila de arriba
    Given estoy en Inicio
    Then arriba del menú veo «Inicio» marcado a la izquierda y ⓘ a la derecha
    And la lista de debajo no lleva «Inicio»

  @id:companies-446-2
  Example: Empresa solo para quien tiene algo dentro
    Given un menú con la sección «Empresa» y sus páginas de prueba, ninguna que yo pueda abrir
    Then no veo «Empresa» en el menú

  @id:companies-446-3
  Example: El orden de una sección
    Given un menú con la sección «Empresa» y sus páginas de prueba
    And que soy propietario
    When abro «Empresa»
    Then veo Estructura, Equipo, Roles, Historial, Página pública, Facturación y Ajustes, en ese orden
    And solo las que puedo abrir

@issue(#446)
Rule: El menú se suelta con la chincheta tachada y se fija con la chincheta

  @id:companies-446-4
  Example: Soltar y fijar
    Given que el menú está fijo
    When pulso la chincheta tachada
    Then el menú se pliega
    And al pasar el ratón se abre flotando con la chincheta para fijarlo

@issue(#446)
Rule: Una sección cerrada se asoma con el ratón

  @id:companies-446-5
  Example: Asomar una sección
    Given un menú con la sección «Empresa» y sus páginas de prueba
    And que «Empresa» está cerrada
    When dejo el ratón encima un momento
    Then se despliega
    And al sacar el ratón se pliega
    And si hago clic se queda abierta, también en la página siguiente

@issue(#446)
Rule: En el móvil y la tableta el menú lleva la misma fila de arriba y se cierra deslizando

  @id:companies-446-6
  Example: Inicio en el móvil
    Given que estoy en el móvil en Inicio
    When abro el menú
    Then veo Inicio y «Sobre worKampo» arriba
    And al deslizar el menú hacia la izquierda se cierra

@issue(#448)
Rule: «Recientes», en el pie del menú, enseña las últimas páginas que he abierto y solo las que puedo abrir

  @id:companies-448-1
  Example: Volver a una página reciente
    Given que he abierto Estructura y después Equipo
    When estoy en Inicio
    Then en «Recientes» veo Equipo y Estructura
    And al pulsar «Estructura» la abro

  @id:companies-448-2
  Example: Solo lo que puedo abrir
    Given que ya no puedo abrir Equipo
    Then «Equipo» no sale en «Recientes»

@issue(#359)
Rule: Toda página lleva junto a su título un icono que copia su enlace, y se ve siempre en táctil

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

@issue(#685)
Rule: Un dato se copia junto a él, en su ficha o en la vista rápida del avatar, nunca desde la tabla ni desde el menú de su fila
# Se ve siempre si copiar es a lo que se viene (el enlace de una invitación, la referencia de un error); si es un extra, al pasar el ratón por su línea o al llegar con el teclado, y siempre en táctil. Oculto guarda su sitio. La cadena para un enlace y dos hojas para un dato (email, código). Solo se copia lo que se pegaría en otro sitio: no nombres, fechas ni cantidades.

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

@issue(#359)
Rule: Las pestañas de una página van en la URL, sin la de por defecto

  @id:companies-359-4
  Example: La pestaña va en la URL
    Given una página de prueba con las pestañas «General» (por defecto) y «Avanzado»
    When elijo «Avanzado» y recargo, o abro el enlace copiado
    Then se abre «Avanzado»
    And la pestaña por defecto no añade nada a la URL

@issue(#359)
Rule: El «?» de ayuda se ve siempre mientras la ayuda esté encendida, y enlaza a la clave sacada de la ruta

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

@issue(#359)
Rule: La comprobación de la ayuda lista las claves sin artículo sin fallar, y falla con los artículos sin página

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

@issue(#359)
Rule: Las páginas de sistema y la entrada no llevan enlace ni ayuda, y una página puede cambiar su clave de ayuda

  @id:companies-359-10
  Example: Las páginas de sistema no llevan enlace ni ayuda
    Given que abro una página que no existe dentro de «acme»
    Then la página «no encontrada» no tiene icono de enlace ni «?»
    And la comprobación de la ayuda no la lista como clave sin artículo

  @id:companies-359-11
  Example: Una página cambia su clave de ayuda
    Given una página de prueba que declara «help: 'home#primeros-pasos'»
    Then su «?» enlaza a «/docs/home#primeros-pasos»

@issue(#369)
Rule: El drawer abierto vive en la URL de su página

  @id:companies-369-5
  Example: El enlace del drawer abre el drawer
    Given que tengo abierto el drawer «?item=7» de la página de prueba
    When copio su enlace y lo abro en otra pestaña
    Then se abre la página con ese drawer abierto

@issue(#369)
Rule: El «?» del drawer enlaza a la clave de su página más el nombre de su parámetro

  La segunda línea del ejemplo aprobado (si ese artículo no existe, la ayuda muestra el de la página) es del centro de ayuda (PRD #15), que aún no existe: aquí el «?» ya enlaza a la clave final.

  @id:companies-369-6
  Example: El «?» del drawer enlaza a su clave
    Given que tengo abierto el drawer de la página de prueba
    Then su «?» enlaza a «/docs/<página>/item»

@issue(#369)
Rule: La comprobación de la ayuda lee los drawers declarados por las rutas

  @id:companies-369-7
  Example: La comprobación de la ayuda ve los drawers
    Given que la página de prueba declara su drawer «item» y no existe su artículo
    When lanzo la comprobación de la ayuda
    Then el informe lista «<página>/item» como clave sin artículo

@issue(#279)
Rule: En mi menú de usuario cambio el idioma y el tema en una línea cada uno, y los avisos de esos cambios salen fuera del menú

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

@issue(#280)
Rule: Con sesión, las pantallas fuera de una empresa muestran mi avatar arriba a la derecha, y desde él cambio idioma o tema o cierro sesión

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

@issue(#280)
Rule: Las páginas de sistema no muestran ni idioma ni cuenta, y dicen con su icono qué ha pasado

  @id:companies-280-3
  Example: Las páginas de sistema no muestran ni idioma ni cuenta
    Given abro una dirección que no existe
    Then veo "Página no encontrada" con su icono junto al título
    And arriba a la derecha no hay nada

@issue(#280)
Rule: Una tarjeta que no cabe en la ventana empieza arriba y la página hace scroll entera hasta el pie

  @id:companies-280-4
  Example: Una tarjeta que no cabe empieza arriba
    Given una ventana de poca altura
    When abro crear empresa
    Then la barra y el principio de la tarjeta se ven enteros
    And la página hace scroll hasta el pie

@issue(#315)
Rule: Cada pantalla fuera de una empresa nombra la pestaña con el título de la pantalla

  @id:companies-315-1
  Example: Cada pantalla fuera de una empresa nombra la pestaña
    Given he entrado y no estoy en ninguna empresa
    When abro el selector de empresas
    Then el título de la pestaña es "Elige una empresa · worKampo"
    When abro crear empresa
    Then el título de la pestaña es "Crear empresa · worKampo"

@issue(#446)
Rule: Inicio, Notificaciones, «Sobre worKampo» y Buscar comparten la fila de arriba del sidebar, y el botón de cuenta de las pantallas de tarjeta dice quién ha entrado

  @id:companies-313-1
  Example: Inicio a la izquierda y las herramientas a la derecha en una fila
    Given el sidebar está desplegado
    And Notificaciones y Buscar ocupan sus huecos de la shell
    Then veo «Inicio» a la izquierda
    And a su derecha, como iconos y en este orden, la campana de Notificaciones, ⓘ «Sobre worKampo» y la lupa de Buscar
    And Buscar es un icono, no un campo que crece

  @id:companies-313-2
  Example: En el rail, los iconos van en columna
    Given el sidebar está plegado
    And Notificaciones y Buscar ocupan sus huecos de la shell
    Then veo en columna y en este orden Inicio, la campana, ⓘ y la lupa

  @id:companies-313-3
  Example: El botón de cuenta dice quién ha entrado
    Given he entrado y estoy en el selector de empresas
    Then arriba a la derecha veo mi avatar, mi nombre y mi email
    When lo abro en el móvil
    Then solo veo mi avatar

@issue(#455)
Rule: La empresa tiene su código, con el formato del de las cuentas, único entre empresas y distinto del slug, que nunca cambia

  @id:companies-455-1
  Example: La empresa tiene su código, distinto del slug
    When creo la empresa "Northwind" con el slug "northwind"
    Then la empresa tiene un código con el mismo formato, único entre empresas
    And cambiar su slug más adelante no cambia su código

@issue(#455)
Rule: Las personas de una empresa viven en su shard: DB_GLOBAL guarda un índice de mis empresas y para entrar manda el miembro del shard

  @id:companies-455-2
  Example: Crear empresa escribe el índice en global y el miembro en su shard
    When creo la empresa "Northwind"
    Then DB_GLOBAL tiene la empresa y mi fila del índice (core_memberships) con estado activo y rol principal "owner"
    And su shard tiene mi miembro (core_members) con la copia de mi nombre, email, avatar y código
    And la unidad raíz del shard tiene el nombre "Northwind"
    And repetir la creación con la misma clave no duplica nada

  @id:companies-455-3
  Example: Para entrar en una empresa manda el miembro del shard
    Given soy miembro activo de "northwind" en el índice
    When mi miembro del shard está suspendido
    Then /api/t/northwind/… me responde 404, igual que una empresa que no existe
    And la suite de aislamiento sigue en verde

  @id:companies-455-4
  Example: Mis empresas se leen del índice
    Given soy miembro activo de "northwind" y "sol-bakery" y suspendido en "clinica-norte"
    When pido mis empresas
    Then veo "northwind" y "sol-bakery" con su rol, paginadas como hasta ahora, y no "clinica-norte"

@issue(#455)
Rule: Las copias de mis datos y de los de la empresa en su shard se ponen al día por una cola, nunca vuelven atrás, y el cron diario arregla lo que falte

  @id:companies-455-5
  Example: Un cambio de mis datos deja un mensaje por shard
    Given soy miembro de dos empresas del mismo shard
    When cambian mis datos (mi email al entrar con un email verificado nuevo, o mi nombre al darlo al crear empresa)
    Then queda un mensaje en la cola para ese shard, con el valor nuevo y la fecha del cambio

  @id:companies-455-6
  Example: El consumidor escribe la copia y no vuelve atrás
    Given un mensaje con mi nombre "Ana Ruiz" y la fecha T2
    When el consumidor lo procesa
    Then mis miembros de ese shard muestran "Ana Ruiz"
    And un mensaje repetido, o uno atrasado con la fecha T1 anterior, no cambia la copia

  @id:companies-455-7
  Example: Un mensaje que agota los reintentos acaba en la cola de fallidos y el cron lo recupera
    Given un mensaje que falla en todos sus reintentos
    Then acaba en la cola de fallidos y queda guardado
    When pasa el cron diario
    Then la copia queda escrita y el mensaje guardado se borra

  @id:companies-455-8
  Example: El cron arregla una copia atrasada aunque nunca se enviara su mensaje
    Given mi copia en el shard es anterior a mis datos en DB_GLOBAL
    When pasa el cron diario
    Then la copia queda al día

  @id:companies-455-9
  Example: El nombre y el logo de la empresa llegan a su unidad raíz
    When cambian el nombre o el logo de "Northwind" en core_companies
    Then la unidad raíz de su shard los muestra, con las mismas reglas de E12 a E14

@issue(#103)
Rule: Quien entra en algo de su empresa que no puede ver ve «No tienes acceso a esto» dentro de la app, con el menú alrededor; quien no es miembro ve la 404

  @id:companies-103-1
  Example: Una sección que no puedo ver se muestra en el área de contenido
    Given soy Miembro de "Northwind Logistics"
    When abro por su URL una sección que no puedo ver
    Then veo en el área de contenido "No tienes acceso a esto", "Error 403" e "Ir al inicio"
    And el menú sigue alrededor
    And el foco está en el título

  @id:companies-103-2
  Example: «Ir al inicio» lleva al Inicio de la empresa
    Given veo "No tienes acceso a esto"
    When elijo "Ir al inicio"
    Then llego al Inicio de "Northwind Logistics"

  @id:companies-103-3
  Example: Una empresa de la que no soy miembro responde 404, no 403
    Given no soy miembro de "Contoso"
    When abro una página de "Contoso"
    Then veo la 404, no la 403

  @id:companies-103-4
  Example: El backoffice usa la misma 403 con su menú
    Given soy del equipo del backoffice con el rol Soporte
    When abro por su URL una sección del backoffice que no puedo ver
    Then veo en el área de contenido "No tienes acceso a esto", "Error 403" e "Ir al inicio", con el menú del backoffice alrededor

  @id:companies-103-5
  Example: Un drawer abierto por enlace con un registro fuera de mi rama muestra la 404 dentro
    Given soy Administrador solo de "Sede Norte"
    When abro por su enlace la ficha de un registro de "Sede Sur"
    Then se abre la lista y el drawer muestra la 404 dentro, no la 403

@issue(#103)
Rule: Una acción que recibe 403 no cambia de pantalla: avisa y la pantalla se refresca sin el botón de esa acción

  @id:companies-103-6
  Example: Una acción sin permiso avisa y refresca la pantalla
    Given tengo una pantalla abierta y pierdo el permiso de la acción
    When la hago y la API responde 403
    Then veo el aviso "No tienes permiso para hacer esto. Puede que tu acceso haya cambiado."
    And sigo en la misma pantalla, que se refresca sin el botón de esa acción

  @id:companies-103-7
  Example: En un drawer abierto la acción sin permiso no pierde lo escrito
    Given tengo un drawer abierto con cambios escritos y pierdo el permiso de guardar
    When guardo y la API responde 403
    Then veo el aviso de la regla anterior, el drawer sigue abierto con lo escrito y el botón de guardar desaparece

# Empresa de los ejemplos de las unidades: «Northwind Logistics», con Sede Norte (Almacén Norte, Oficina Norte),
# Sede Sur (Almacén Sur) y Finanzas, todas activas salvo donde se dice.

@issue(#613)
Rule: La estructura de la empresa es un árbol de unidades cuya primera fila es la empresa, y se ve en Empresa › Estructura

  @id:companies-73-1
  Example: El árbol empieza por la empresa y enseña cada unidad con su tipo y sus personas
    Given soy Propietario de "Northwind Logistics"
    When abro Empresa › Estructura
    Then la primera fila es la empresa, con su nombre, su logo y la etiqueta "Empresa", sin menú
    And debajo veo el árbol de las unidades activas, cada una con su avatar cuadrado de iniciales, su tipo, cuántas personas tienen acceso y, si no hay administrador en ella ni más arriba (sin contar los de toda la empresa), la insignia "Sin administrador", sin nombres de administradores
    And las cifras "Unidades activas", "Unidades sin administrador", "Unidades desactivadas" y "Todas las unidades" filtran la lista, y la de inicio es "Unidades activas"

@issue(#613)
Rule: La empresa es siempre la raíz visible del árbol, también sin unidades; su fila es una referencia con el fondo de la página, y la empresa nunca es un lugar, solo «toda la empresa»

  @id:companies-589-1
  Example: Sin unidades se ven la raíz y el hueco de la primera unidad, que desaparece al crearla
    Given "Northwind Logistics" aún no tiene unidades y soy su Propietario
    When abro Empresa › Estructura
    Then veo el árbol con la fila de "Northwind Logistics", la etiqueta "Empresa" y "Toda la empresa · 1 persona con acceso"
    And debajo de ella "Aún no hay unidades", el texto que explica para qué sirven y "Añadir unidad", sin búsqueda ni filtros
    And al crear "Sede Norte" con "Añadir unidad", aparece como fila bajo "Northwind Logistics" y el hueco desaparece

  @id:companies-589-2
  Example: La empresa se elige como «toda la empresa», nunca como un sitio más
    Given estoy creando o moviendo una unidad
    When elijo "Northwind Logistics" en "Dentro de" o en "Nuevo lugar"
    Then el selector muestra "Northwind Logistics (toda la empresa)"
    And la fila de "Northwind Logistics" en el árbol no tiene menú ni ficha, y lleva el fondo de la página y no el de la tarjeta

@issue(#613)
Rule: Estructura se dibuja como un árbol sin cabeceras ni columnas, igual en escritorio, tableta y móvil, y los botones ✓ y ✕ del campo que se guarda solo dicen qué hacen

  @id:companies-613-1
  Example: El árbol no tiene cabeceras y cada unidad va sangrada bajo la que la contiene
    Given soy Propietario de una empresa con "Sede Norte" y, dentro, "Almacén Norte"
    When abro Empresa › Estructura
    Then veo un árbol sin cabeceras ni columnas, con la empresa como primera fila
    And "Almacén Norte" aparece bajo "Sede Norte", sangrado un nivel, con «N personas con acceso aquí»

  @id:companies-613-2
  Example: El chevron pliega una rama
    Given veo el árbol con "Sede Norte" desplegada
    When pulso su chevron
    Then "Almacén Norte" se oculta, el chevron dice «Desplegar Sede Norte» y tiene aria-expanded="false"

  @id:companies-613-3
  Example: La búsqueda enseña el camino atenuado, que no cuenta como resultado
    Given busco "Almacén"
    Then veo "Almacén Norte" con el texto resaltado
    And "Sede Norte" aparece atenuada, como camino, y no cuenta en el número de resultados

  @id:companies-613-4
  Example: La tabla de Estructura no ofrece columnas ni orden
    Given estoy en Estructura con una búsqueda escrita
    Then no se ofrecen «Columnas» ni «Ordenar»: el botón «Opciones de la tabla» no se dibuja

  @id:companies-613-5
  Example: En el móvil es el mismo árbol
    Given estoy en un móvil
    When abro Empresa › Estructura
    Then veo el mismo árbol, con filas de al menos 56 px de alto

  @id:companies-613-6
  Example: ✓ y ✕ enseñan su tooltip al pasar el ratón y con el foco
    Given edito el nombre de una unidad en su ficha
    When paso el ratón por ✓ por primera vez
    Then sale el tooltip «Guardar · Enter»
    And con el foco del teclado en ✕ sale «Descartar cambios · Esc»

@issue(#396)
Rule: Las tablas principales de una página tienen vistas predefinidas: cada cifra es una vista, y un botón de vistas dice cuál está activa y si tiene cambios
# Estructura tiene cuatro: «Unidades activas» (la de inicio), «Unidades sin administrador» (solo para quien ve esa cifra), «Unidades desactivadas» y «Todas las unidades». Equipo tiene dos: «Todos los miembros» (la de inicio) y «Propietarios y administradores». El Historial tiene una, «Todos los cambios».

  @id:companies-396-1
  Example: Una cifra es una vista
    Given abro Empresa › Estructura
    When elijo la cifra "Unidades sin administrador"
    Then la tabla se filtra, y el botón de vistas dice "Unidades sin administrador"
    And el botón de filtros dice "Filtros de la vista: …" con su cifra hueca

  @id:companies-396-2
  Example: En la vista de inicio, solo el icono
    Given abro Empresa › Estructura sin nada en la URL
    Then el botón de vistas es solo el icono, y "Unidades activas" es la vista marcada en su menú

  @id:companies-396-3
  Example: Editar una vista
    Given estoy en la vista "Unidades desactivadas"
    When cambio un filtro
    Then el botón de vistas lleva el punto naranja, y el de filtros dice "Filtros: …" con su cifra rellena
    When elijo "Restablecer vista"
    Then vuelven los filtros de la vista y el punto desaparece

  @id:companies-396-4
  Example: Quitar la vista
    Given estoy en "Unidades desactivadas" con una búsqueda escrita
    When pulso la X "Quitar la vista"
    Then vuelvo a "Unidades activas", sin búsqueda ni cambios

  @id:companies-396-5
  Example: Una tabla sin vistas propias
    Given abro Empresa › Historial
    Then su botón de vistas ofrece una sola, "Todos los cambios"
    And "Restablecer tabla" ya no está en el menú "…"

  @id:companies-396-6
  Example: La URL
    Given estoy en "Todas las unidades" con una búsqueda escrita
    When recargo la página
    Then veo la misma vista con la misma búsqueda, y la URL solo lleva `view=` y lo que difiere de la vista

  @id:companies-396-7
  Example: En el móvil
    Given abro Empresa › Estructura en un móvil
    When elijo "Unidades desactivadas" en el botón de vistas
    Then el botón, con el nombre de la vista, baja a su propia línea bajo la barra

@issue(#356)
Rule: Cada persona guarda sus propias vistas de una tabla, las renombra y las elimina, y vuelve a la última que usó
# Una vista guarda todo lo que controla la tabla: filtros, búsqueda, orden, columnas visibles y tamaño de página. Son de cada persona, empresa y tabla: hoy, Estructura, Equipo e Historial. Salen en el menú de vistas en «Guardadas», después de «Predefinidas»; con alguna guardada, el botón de vistas lleva siempre el nombre de la actual.
# Guardar está en gris mientras no haya cambios. El nombre es obligatorio («Escribe un nombre para la vista»), de 40 caracteres como mucho, y no repite el de otra vista de la tabla, tampoco el de una predefinida, sin distinguir mayúsculas. Las predefinidas no se renombran ni se eliminan.
# Se recuerda la última vista usada, predefinida o guardada, no sus cambios sin guardar. Un enlace con `view=`, o con cualquier otra cosa en la dirección (también un registro abierto, cuya fila esa vista podría no enseñar), manda sobre ella: compartirlo o recargar enseña la misma tabla, y cambiarla ahí no sustituye a la última usada: solo lo hace usar otra vista, elegida en el menú o abierta con un enlace que la nombra; si ya no existe, se entra en la de inicio.
# Lo que una vista guardada nombra y la tabla ya no tiene (un valor, una columna) se ignora. El tope de vistas por persona y tabla es configuración del entorno. Guardar, cambiar o eliminar una vista no deja entrada en el historial de la empresa.

  @id:companies-356-1
  Example: Guardar una vista
    Given he filtrado Empresa › Estructura por un tipo
    When elijo "Guardar vista…" y la llamo "Mis almacenes"
    Then "Mis almacenes" sale en "Guardadas" y es la vista actual, sin cambios

  @id:companies-356-2
  Example: El nombre de una vista se valida
    Given ya tengo la vista "Mis almacenes"
    When guardo otra como "mis ALMACENES"
    Then veo "Ya hay una vista con ese nombre" y no se guarda

  @id:companies-356-3
  Example: Guardar los cambios o una vista nueva
    Given estoy en "Mis almacenes" y cambio el orden
    When elijo "Guardar cambios"
    Then la vista queda con el orden nuevo
    And con otro cambio, "Guardar como nueva…" crea otra y "Mis almacenes" no cambia

  @id:companies-356-4
  Example: Eliminar una vista
    Given estoy en "Mis almacenes"
    When elijo "Eliminar vista" y confirmo
    Then desaparece de "Guardadas" y vuelvo a la vista de inicio

  @id:companies-356-5
  Example: Las vistas guardadas son de cada persona y de cada empresa
    Given he guardado "Mis almacenes" en "Northwind Logistics"
    Then otra persona de "Northwind Logistics" no la ve, ni yo en "Granja Sur"
    And quien abre un enlace con mi vista ve la de inicio, sin error

  @id:companies-356-6
  Example: Se entra con la última vista usada
    Given la última vista que usé en Estructura es "Mis almacenes"
    When abro Estructura desde otro equipo, sin `?view=`
    Then entro en "Mis almacenes", sin cambios pendientes

  @id:companies-356-7
  Example: Una vista que envejece
    Given "Mis almacenes" filtra por un valor que ya no existe
    When la abro
    Then se ignora esa parte y se aplica el resto, sin error

  @id:companies-356-8
  Example: El tope de vistas guardadas
    Given tengo el máximo de vistas guardadas en esta tabla
    Then "Guardar vista…" está desactivado y su tooltip dice por qué

  @id:companies-356-9
  Example: Quien sale de la empresa pierde sus vistas
    Given "Ana" tiene vistas guardadas en "Northwind Logistics"
    When termina su salida de la empresa
    Then sus vistas de esa empresa ya no existen

@issue(#573)
Rule: Una unidad nueva se crea dentro de otra, con un nombre que no se repite en el mismo sitio

  @id:companies-73-3
  Example: Crear una unidad dentro de otra le da su código
    Given soy Propietario y estoy en Empresa › Estructura
    When elijo "Añadir dentro" en "Sede Norte", escribo el nombre "Almacén Este", elijo el tipo sugerido "Área" y pulso "Crear unidad"
    Then veo el aviso "Unidad creada"
    And "Almacén Este" aparece dentro de "Sede Norte", activa, y su ficha lleva su código en la cabecera con el botón de copiar

  @id:companies-73-4
  Example: El nombre no se repite entre hermanas, sin distinguir mayúsculas
    Given estoy creando una unidad dentro de "Sede Norte"
    When escribo el nombre "almacén norte"
    Then veo "Ya hay una unidad con ese nombre en el mismo sitio." y no se crea
    And tampoco se crea si escribo "Almacén Norte" con la tilde escrita aparte, una «e» y su tilde combinada (nota 573)
    And el mismo nombre dentro de "Sede Sur" sí se puede usar

  @id:companies-73-5
  Example: Cerrar una unidad nueva con algo escrito pregunta antes
    Given he escrito un nombre en una unidad nueva sin crearla
    When cierro la ficha
    Then se me pregunta antes de descartar lo escrito

@issue(#73)
Rule: En la ficha de una unidad que ya existe, el nombre y el tipo se guardan campo a campo

  @id:companies-73-6
  Example: Enter guarda el nombre y Esc lo deja como estaba
    Given tengo abierta la ficha de "Almacén Norte"
    When cambio el nombre a "Almacén Central" y pulso Enter
    Then veo ✓ y el aviso "Nombre guardado", y el árbol muestra "Almacén Central"
    And si en vez de Enter pulso Esc, se queda "Almacén Norte" sin guardar

  @id:companies-73-7
  Example: Un nombre vacío o repetido se queda en el campo con su error
    Given tengo abierta la ficha de "Almacén Norte"
    When dejo el nombre vacío o escribo "Oficina Norte" y salgo del campo
    Then el campo se queda con su error y no se guarda nada

  @id:companies-73-8
  Example: Un tipo nuevo se guarda y sale entre las sugerencias
    Given tengo abierta la ficha de "Finanzas"
    When escribo el tipo "Departamento" y salgo del campo
    Then veo el aviso "Tipo guardado"
    And "Departamento" sale entre las sugerencias del tipo en las demás fichas

@issue(#617)
Rule: El tipo se edita en la ficha con los mismos controles que el nombre y además se puede elegir de una lista que el nombre no tiene: los tipos del core que pueden ir ahí y, detrás, los propios que ya usa la empresa

  @id:companies-613-7
  Example: Elegir un tipo de la lista lo guarda al momento, sin ✓
    Given tengo abierta la ficha de "Finanzas", de tipo "Sede"
    When elijo "Área" en la lista del tipo, aunque antes haya escrito otra cosa sin guardarla
    Then se guarda "Área" sin pulsar ✓ y veo «Guardado»

  @id:companies-613-8
  Example: Un tipo escrito se guarda con Enter, ✓ o al salir, y mientras no, Esc o ✕ lo deshacen
    Given tengo abierta la ficha de "Finanzas", de tipo "Sede", y he escrito "Ár" en el tipo sin guardarlo
    When pulso Enter, pulso ✓ o salgo del campo
    Then se guarda "Ár" y veo «Guardado»
    And si en vez de eso pulso ✕, vuelve "Sede" sin guardar nada
    And si pulso Esc con la lista abierta, el primero solo cierra la lista y el segundo vuelve a "Sede"
    And si el tipo escrito no vale, se queda en el campo con su error

@issue(#617)
Rule: Todas las empresas tienen cinco tipos de unidad del core, Sede, Área, Equipo, Edificio y Almacén, cada uno con su icono y traducido; un tipo propio también vale, sin icono y como se escribió
# En inglés: Site, Area, Team, Building y Warehouse. En catalán: Seu, Àrea, Equip, Edifici y Magatzem.
# Un tipo del core se reconoce escrito en cualquiera de los tres idiomas, sin contar mayúsculas, tildes ni espacios alrededor. También si se guardó por su nombre antes de existir esta regla.
# Se ve en el idioma de quien mira en todo sitio donde sale: la fila, la ficha, el filtro, la búsqueda, la lista del campo y el historial.

  @id:companies-617-1
  Example: Una empresa nueva ya tiene tipos para elegir
    Given una empresa sin unidades
    When abro "Nueva unidad" y entro en el campo Tipo
    Then la lista ofrece "Sede", "Área", "Equipo", "Edificio" y "Almacén", cada uno con su icono

  @id:companies-617-2
  Example: Un tipo del core escrito a mano se reconoce
    When creo la unidad "Oficina Central" con el tipo "edificio"
    Then su fila muestra "Edificio" con su icono
    And con la app en inglés muestra "Building"

  @id:companies-617-3
  Example: Un tipo propio sigue valiendo
    When cambio el tipo de "Finanzas" a "Departamento"
    Then su fila muestra "Departamento", sin icono, en cualquier idioma
    And "Departamento" sale en la lista detrás de los del core

@issue(#617)
Rule: Cada tipo del core solo puede ir en ciertos sitios, y se comprueba al crear la unidad y al cambiar su tipo
# La Sede solo cuelga de la empresa. El Edificio, de la empresa, de una Sede o de un Área. Área, Equipo y Almacén, de cualquier unidad.
# Dentro de una unidad de tipo propio va cualquiera menos la Sede. Un tipo propio va en cualquier sitio.
# La lista del campo solo ofrece los tipos del core que pueden ir ahí.
# Mover una unidad no mira el tipo. Una unidad que ya está donde su tipo no puede ir se queda como está, y se puede renombrar, hasta que se cambie su tipo.

  @id:companies-617-4
  Example: Una sede no va dentro de otra unidad
    When escribo el tipo "Sede" en una unidad que cuelga de "Almacén Norte"
    Then veo «"Sede" no puede ir dentro de Almacén Norte.» y el tipo no se guarda

@issue(#73)
Rule: Mover una unidad se lleva lo que tiene dentro, dice quién gana y quién pierde el acceso y nunca deja un ciclo

  @id:companies-73-9
  Example: El diálogo de mover no ofrece la propia rama ni lo desactivado, y dice qué cambia
    Given estoy en Empresa › Estructura
    When elijo "Mover…" en "Almacén Norte"
    Then el selector "Nuevo lugar" no ofrece "Almacén Norte", lo que tiene dentro ni las unidades desactivadas
    And "Mover" está desactivado mientras el sitio elegido es "Sede Norte"
    And el diálogo dice que pierde el acceso quien solo lo tenía por "Sede Norte" y lo gana quien lo tenga en el nuevo lugar

  @id:companies-73-10
  Example: Mover una unidad se lleva lo que tiene dentro
    Given he elegido "Sede Sur" como nuevo lugar de "Almacén Norte"
    When pulso "Mover"
    Then veo el aviso "Almacén Norte está ahora dentro de Sede Sur"
    And lo que tenía dentro se mueve con ella

  @id:companies-73-11
  Example: Dos movimientos cruzados a la vez no dejan un ciclo
    Given dos personas mueven a la vez "Sede Norte" dentro de "Sede Sur" y "Sede Sur" dentro de "Sede Norte"
    When llegan los dos movimientos
    Then se aplica solo uno, el otro se rechaza y el árbol no tiene ningún ciclo

  @id:companies-73-12
  Example: La API rechaza un ciclo, un sitio desactivado y un nombre repetido
    Given pido por la API mover "Sede Norte" dentro de "Almacén Norte", o crear o mover una unidad dentro de una desactivada, o dejar dos hermanas con el mismo nombre
    When llega la petición
    Then se rechaza y nada cambia

@issue(#73)
Rule: Desactivar una unidad desactiva lo que tiene dentro, dice quién pierde el acceso y no borra nada; reactivarla solo la enciende a ella y solo si lo de arriba está activo

  @id:companies-73-13
  Example: Desactivar Sede Norte cuenta lo que se apaga y quién pierde el acceso
    Given 1 persona tiene acceso solo en "Almacén Norte"
    When elijo "Desactivar…" en "Sede Norte"
    Then el diálogo "¿Desactivar Sede Norte?" dice que "Sede Norte" y las 2 unidades que tiene dentro dejan de dar acceso, que 1 persona pierde el acceso que tenía solo ahí y que no se borra nada
    And al confirmar veo el aviso "Sede Norte desactivada", y las tres salen de "Unidades activas" y aparecen en "Unidades desactivadas"

  @id:companies-73-14
  Example: Reactivar una unidad la enciende al momento y deja desactivado lo de dentro
    Given "Sede Norte" está desactivada
    When elijo "Reactivar" en su menú
    Then se reactiva al momento con el aviso "Sede Norte vuelve a estar activa" y sus accesos vuelven a valer
    And las unidades de dentro siguen desactivadas hasta que se reactive cada una

  @id:companies-73-15
  Example: Lo desactivado no se elige y no se reactiva por debajo de lo desactivado
    Given "Sede Norte" está desactivada
    Then ni "Sede Norte" ni lo que tiene dentro se pueden elegir en el selector de unidad
    And "Almacén Norte" no ofrece "Reactivar" mientras "Sede Norte" siga desactivada

@issue(#586)
Rule: Mover o desactivar se confirma solo si lo que cambia sigue siendo lo que el diálogo enseñó; si no, nada cambia y el diálogo enseña lo nuevo para volver a confirmar

  @id:companies-586-1
  Example: Mover se rechaza si quién pierde o gana el acceso cambió mientras decidía, y se confirma con lo nuevo
    Given 1 persona tiene acceso solo en "Sede Norte"
    And he elegido "Sede Sur" como nuevo lugar de "Almacén Norte" y el diálogo dice que esa persona pierde el acceso
    And otra persona mueve "Sede Sur" dentro de "Sede Norte"
    When pulso "Mover"
    Then "Almacén Norte" sigue dentro de "Sede Norte" y el diálogo dice "La estructura ha cambiado mientras decidías. Revisa lo que cambia ahora y vuelve a confirmar."
    And el diálogo ya no dice que esa persona pierda el acceso
    And al pulsar "Mover" otra vez, "Almacén Norte" pasa a estar dentro de "Sede Sur"

  @id:companies-586-2
  Example: Desactivar se rechaza si lo que se apaga cambió mientras decidía, y se confirma con lo nuevo
    Given el diálogo "¿Desactivar Sede Norte?" dice que "Sede Norte" y las 2 unidades que tiene dentro dejan de dar acceso
    And otra persona mueve "Finanzas" dentro de "Sede Norte"
    When pulso "Desactivar"
    Then no se desactiva nada y el diálogo dice "La estructura ha cambiado mientras decidías. Revisa lo que cambia ahora y vuelve a confirmar."
    And el diálogo dice ahora que se apagan "Sede Norte" y las 3 unidades que tiene dentro
    And al confirmar otra vez se desactivan las cuatro

@issue(#73)
Rule: La empresa es la raíz del árbol: nadie la renombra, la mueve ni la desactiva desde aquí

  @id:companies-73-16
  Example: La raíz no se renombra, no se mueve y no se desactiva
    Given la empresa es la raíz del árbol
    When intento renombrarla, moverla o desactivarla, desde la pantalla o por la API
    Then no hay forma de hacerlo y la API lo rechaza

@issue(#613)
Rule: Cambia la estructura quien es Propietario o Administrador, solo en lo que hay dentro de donde lo es; el resto la consulta sin ver los accesos

  @id:companies-73-17
  Example: Un Miembro o un Lector solo consulta la estructura
    Given soy Miembro o Lector de "Northwind Logistics"
    When abro Empresa › Estructura
    Then veo el árbol y el aviso "Solo puedes consultar la estructura. Para cambiarla, pídeselo a un propietario o administrador."
    And no veo "+ Nueva" ni el menú de las filas, y la ficha se lee sin editar
    And no veo quién tiene acceso: ni nombres en las filas, ni la pestaña "Accesos", ni lo que cambia al mover o desactivar
    And si pido por la API crear, cambiar, mover, desactivar o reactivar una unidad, o ver sus accesos, recibo 403

  @id:companies-73-18
  Example: Un Administrador de una rama cambia lo que hay dentro, nunca su propia unidad
    Given soy Administrador solo de "Sede Norte"
    When abro Empresa › Estructura
    Then veo el aviso "Puedes cambiar lo que hay dentro de Sede Norte. Sede Norte y el resto los ves sin poder cambiarlos."
    And creo, renombro, muevo, desactivo y reactivo unidades dentro de "Sede Norte"
    And "Sede Norte" no tiene menú y su ficha se lee sin editar
    And veo los accesos de "Sede Norte" y de lo que tiene dentro, no los de "Sede Sur" ni "Finanzas"
    And la API rechaza que cambie, mueva o desactive "Sede Norte", que cree o mueva algo fuera de ella y que toque "Sede Sur" o "Finanzas"

@issue(#73)
Rule: Las unidades de otra empresa no existen para mí, la pida con la dirección que la pida

  @id:companies-73-19
  Example: Una unidad de otra empresa responde 404
    Given soy miembro de "Northwind Logistics" y no de "Contoso"
    When pido por la API, con la dirección de "Northwind Logistics" o la de "Contoso", ver o cambiar una unidad de "Contoso"
    Then recibo 404, como si no existiera

@issue(#73)
Rule: Quien se queda sin ningún acceso en la empresa ve que ya no tiene acceso, y vuelve a entrar si se lo devuelven

  @id:companies-73-20
  Example: Con la única unidad de mi acceso desactivada, la empresa me dice que ya no tengo acceso
    Given mi único acceso en "Northwind Logistics" está en "Almacén Norte"
    When un administrador desactiva "Almacén Norte" y yo abro cualquier página de la empresa
    Then veo "Ya no tienes acceso en Northwind Logistics" y "Ir a mis empresas"
    And si la reactivan, vuelvo a entrar

@issue(#73)
Rule: La lista de unidades se busca y se filtra por si tienen administrador, enseñando dónde está cada resultado

  @id:companies-73-21
  Example: Buscar enseña las unidades con las que las contienen, y el filtro «Sin administrador» no cuenta los de toda la empresa
    Given estoy en Empresa › Estructura
    When busco "alm"
    Then veo "Almacén Norte" y "Almacén Sur" con las unidades que las contienen
    And con el filtro "Sin administrador" veo solo las unidades activas sin administrador en ellas ni más arriba, sin contar los de toda la empresa

@issue(#410)
Rule: La pestaña «Accesos» de una unidad dice quién tiene acceso solo en ella y a quién le viene de más arriba
# De quien llega de más arriba sin ningún acceso en lo que administra quien mira se ven el nombre y el rol, sin ficha ni tarjeta: su ficha es un 404. Lo decide el servidor.

  @id:companies-73-22
  Example: Quién tiene acceso solo aquí y quién por una unidad de más arriba
    Given soy Propietario y tengo abierta la ficha de "Sede Norte", pestaña "Accesos"
    Then veo "Quién tiene acceso solo aquí" con buscador, las 5 primeras personas y "Ver N más"
    And debajo, quién tiene acceso por una unidad de más arriba y por cuál
    And debajo, "Gestionar", que abre Equipo

  @id:companies-410-9
  Example: «Gestionar» abre Equipo filtrado por la unidad
    Given soy Administrador de "Sede Norte" y abro la ficha de "Almacén Norte" en Estructura
    When pulso "Gestionar" en la pestaña "Accesos"
    Then veo Empresa › Equipo filtrado por "Almacén Norte", y puedo quitar ese filtro

  @id:companies-410-10
  Example: Cada persona de «Accesos» abre su ficha en Equipo
    Given estoy en la pestaña "Accesos" de "Almacén Norte"
    When pulso la fila de "Ana", fuera de su avatar
    Then se abre la ficha de Ana en Empresa › Equipo


# Roles y permisos por rama (#74). La matriz aprobada (prototype @ b436469, screens/shared/roles.js), acción por acción:
# - Ver quién está y sus accesos: en la unidad y lo que tiene dentro. Administrador sí; Miembro y Lector no.
# - Invitar y dar o quitar accesos: en la unidad y lo que tiene dentro. Administrador sí; Miembro y Lector no.
# - Quitar a alguien de la empresa: en la unidad y lo que tiene dentro. Administrador sí; Miembro y Lector no.
# - Crear, mover y desactivar unidades: solo en lo que tiene dentro. Administrador sí; Miembro y Lector no.
# - Cambiar el nombre, el logo y el idioma: la empresa, con un acceso en la raíz. Administrador sí; Miembro y Lector no.
# - Ver el historial: la empresa, con un acceso en la raíz. Administrador sí; Miembro y Lector no.
# - Pasar la propiedad y borrar la empresa: la empresa. Solo el Propietario.
# El Propietario lo tiene todo por regla. Ver la estructura y usar la app no son acciones del core: los tiene todo miembro con un acceso.

@issue(#591)
Rule: Cada rol permite en una unidad lo que dice la matriz aprobada, contando sus accesos en esa unidad y más arriba, y nada más

  @id:companies-74-1
  Example: La matriz entera, rol por rol y unidad por unidad
    Given los roles del sistema Propietario, Administrador, Miembro y Lector
    Then cada uno permite lo que dice la matriz aprobada, y nada más
    And se comprueba la matriz entera: cada rol, en la raíz, en "Sede Norte" y en "Almacén Norte", contra cada acción en la raíz, en "Sede Norte", en "Almacén Norte" y en "Sede Sur"
    And las acciones de la matriz y los permisos guardados de cada rol van a la par: ningún permiso nombra una acción que no existe, y toda acción la permite algún rol

  @id:companies-74-4
  Example: Un Administrador en la raíz lo gestiona todo salvo la raíz, y no pasa la propiedad ni borra la empresa
    Given soy Administrador en la raíz
    Then cambio el nombre, el logo y el idioma, y gestiono las personas y las unidades de toda la empresa, salvo la raíz
    And no paso la propiedad ni borro la empresa, que son solo del Propietario

@issue(#591)
Rule: Los permisos son la unión de mis accesos; un acceso en una unidad desactivada o con la pertenencia no activa no da ninguno

  @id:companies-74-5
  Example: Dos accesos suman lo de cada uno
    Given soy Lector en la raíz y Administrador de "Sede Sur"
    Then en "Sede Sur" y "Almacén Sur" puedo lo del Administrador, y en el resto solo ver

  @id:companies-74-6
  Example: Un acceso en una unidad desactivada no da ningún permiso
    Given soy Administrador de "Sede Norte" y "Sede Norte" está desactivada
    Then ese acceso no me da ningún permiso, tampoco en "Almacén Norte"

  @id:companies-74-7
  Example: Con la pertenencia no activa no hay ninguna acción
    Given mi pertenencia a "Northwind Logistics" no está activa (suspendida o saliendo)
    Then no puedo ninguna acción en ninguna unidad, aunque tenga accesos

@issue(#591)
Rule: Una persona tiene un solo acceso en cada unidad; cambiar su rol cambia ese acceso

  @id:companies-74-11
  Example: Dar otro rol en la misma unidad cambia el acceso que ya tenía
    Given "Ana" es Miembro en "Sede Norte"
    When le dan Administrador en "Sede Norte"
    Then tiene un solo acceso en "Sede Norte", ahora de Administrador
    And puede tener a la vez accesos en otras unidades, uno en cada una

  @id:companies-74-12
  Example: Dos roles en la misma unidad de antes se quedan en el más fuerte
    Given "Ana" tiene Miembro y Administrador en "Sede Norte" antes de la migración
    When se aplica la migración
    Then le queda solo Administrador en "Sede Norte"

@issue(#593)
Rule: Nadie da, cambia ni quita sus propios accesos ni los del Propietario, ni fuera de su rama, ni un rol cuyos permisos no tiene en esa unidad

  @id:companies-74-13
  Example: Mis propios accesos no los toco
    Given soy Administrador en la raíz
    When intento darme, cambiarme o quitarme un acceso
    Then se rechaza con el motivo "es tuyo" y nada cambia

  @id:companies-74-14
  Example: Los accesos del Propietario no se tocan, ni el rol Propietario se da
    Given soy Administrador en la raíz
    When intento cambiar o quitar el acceso del Propietario, darle otro, o dar el rol Propietario a alguien
    Then se rechaza con el motivo "es del Propietario" y nada cambia
    And los accesos del Propietario solo cambian al pasar la propiedad

  @id:companies-74-15
  Example: Un acceso fuera de mi rama no lo cambio ni lo quito
    Given soy Administrador solo de "Sede Norte" y "Ana" tiene accesos en "Almacén Norte" y en "Sede Sur"
    When cambio o quito su acceso de "Sede Sur"
    Then se rechaza con el motivo "fuera de tu rama" y nada cambia
    And su acceso de "Almacén Norte" sí lo cambio o lo quito

  @id:companies-74-16
  Example: Doy en mi rama los roles cuyos permisos tengo ahí
    Given soy Administrador solo de "Sede Norte"
    When doy a "Luis" Administrador, Miembro o Lector en "Sede Norte" o dentro
    Then se da, porque tengo ahí los permisos de ese rol
    And un rol con un permiso que no tengo en esa unidad se rechaza con el motivo "no tienes ese rol ahí" (con los roles del sistema no pasa dentro de tu rama; lo prueba el dominio con un rol de prueba)

@issue(#413)
Rule: El último acceso de una persona no se quita
# Se cuenta entre todos los que tiene, también los que no ve quien lo pide; uno en una unidad desactivada no cuenta, porque no deja entrar. Quitárselo todo es quitarla de la empresa (#414). La API responde 409 `companies.last_access`; si dos personas le quitan a la vez los dos que tiene, se queda con uno.

  @id:companies-413-4
  Example: Su único acceso no se puede quitar
    Given "Ana" tiene un solo acceso
    Then ese acceso no se puede quitar, y su ✕ dice "Es su único acceso. Para quitárselo todo, quítalo de la empresa."
    And una petición que lo quita falla sin cambiar nada

@issue(#413)
Rule: Quien gestiona personas en una unidad da, cambia y quita ahí los accesos de los demás, y vale desde su siguiente petición
# Quien no gestiona personas en ninguna unidad recibe siempre el mismo 403 `companies.forbidden`, pida lo que pida. «Los demás» son los que veo en Equipo (#721, en su regla). No se da un acceso en una unidad desactivada. Los cambios de accesos de una empresa tienen su propio límite, aparte del de la estructura; repetir lo que ya hay no escribe nada ni cuenta.
# En su ficha, pestaña «Accesos (N)»: el rol de cada acceso es un selector y detrás va la ✕; cada cambio se guarda al momento, con su aviso y «Deshacer», y la ficha sigue abierta. Sin conexión no cambia nada: «Sin conexión: no se ha podido hacer el cambio. Vuelve a intentarlo.». Si le quito el único que veo, deja de salir en mi Equipo y su ficha se cierra.
# El «+» «Dar acceso», a la derecha de «Dónde puede entrar y con qué rol.», abre un bloque con el rol y «Dónde», que empieza en Miembro y en la unidad más alta donde gestiono personas. Con «Guardar» se da y el bloque se cierra; si falla, sigue abierto con lo elegido.
# Si tras el cambio la persona ya no coincide con los filtros, su fila sigue en su sitio hasta que cambies la vista, y el aviso lo dice: «Ana es ahora Administrador en Sede Norte. Ana ya no coincide con los filtros: sigue en la lista hasta que cambies la vista.».

  @id:companies-413-1
  Example: Dar otro acceso
    Given "Ana" es Miembro en "Sede Norte"
    When le doy acceso de Administrador en "Almacén Sur" y guardo el bloque
    Then su pestaña "Accesos (2)" enseña los dos, cada uno con lo que abarca
    And la ficha sigue abierta y sale un aviso con "Deshacer"

  @id:companies-413-2
  Example: Un acceso repetido no se añade
    Given "Ana" ya es Miembro en "Sede Norte"
    When intento darle Miembro en "Sede Norte"
    Then veo "Ya tiene este acceso." y no se añade nada

  @id:companies-413-3
  Example: Uno que otro de más arriba ya cubre se puede añadir
    Given "Ana" es Administradora de toda la empresa
    When voy a darle Miembro en "Sede Norte"
    Then veo "Ya lo cubre Administrador en toda la empresa. Puedes añadirlo igualmente: sigue si un día se quita aquel."
    And si guardo, se añade

  @id:companies-413-13
  Example: Otro rol donde ya tiene uno lo cambia
    Given "Ana" es Miembro en "Sede Norte"
    When voy a darle Administrador en "Sede Norte"
    Then veo "Ahora es Miembro en Sede Norte. Al guardar, pasa a Administrador."
    And al guardar, ese acceso pasa a Administrador, y "Ana" sigue con un solo acceso en "Sede Norte"

  @id:companies-413-5
  Example: Solo en mi rama y con mis roles
    Given soy Administrador solo de "Sede Norte"
    When doy un acceso
    Then en "Dónde" solo puedo elegir "Sede Norte" y lo que tiene dentro
    And una petición fuera de mi rama responde 404, y una con un rol que no tengo ahí, 403

  @id:companies-413-7
  Example: Cerrar la ficha con un acceso a medias
    Given he abierto "Dar acceso" y elegido un rol sin guardar
    When cierro la ficha
    Then me pregunta "¿Descartar los cambios?" con "Seguir editando" y "Descartar"
    And sin nada elegido, se cierra sin preguntar

  @id:companies-413-15
  Example: Dar acceso desde el menú de la fila
    Given abro el menú de la fila de "Ana", que tiene dos accesos
    When pulso "Dar acceso…"
    Then se abre su ficha en la pestaña "Accesos (2)" con el bloque "Dar acceso" abierto

  @id:companies-413-9
  Example: Cambiar el rol de un acceso
    Given "Ana" es Miembro en "Sede Norte"
    When cambio el rol de ese acceso a Lector
    Then se guarda al momento, sale "Ana es ahora Lector en Sede Norte" con "Deshacer" y queda en Empresa › Historial

  @id:companies-413-10
  Example: Los accesos de la Propietaria no se tocan
    Given soy Administrador de toda la empresa
    When abro la ficha de la Propietaria
    Then sus accesos no tienen "+", ✕ ni selector de rol, y veo "La propiedad se pasa a otra persona desde Empresa › Ajustes."
    And una petición que da, cambia o quita un acceso suyo responde 403

  @id:companies-413-11
  Example: Nadie cambia los suyos
    Given soy Administrador y abro mi propia ficha
    Then veo mis accesos en solo lectura
    And una petición que cambia mis propios accesos responde 403

  @id:companies-413-12
  Example: Un acceso fuera de mi rama
    Given soy Administrador solo de "Sede Norte" y "Ana" tiene también un acceso en "Sede Sur"
    Then su ficha enseña solo el de "Sede Norte", y la pestaña dice "Accesos (1)"
    And una petición que cambia el de "Sede Sur" responde 404
    And puedo quitarle el de "Sede Norte", porque no es el último que tiene

  @id:companies-413-14
  Example: Quitar un acceso vale al momento
    Given le quito a "Ana" su único acceso de Administrador, y sigue como Miembro en otra unidad
    Then su siguiente petición para gestionar personas responde 403, sin esperar a que vuelva a entrar

@issue(#721)
Rule: Solo se da, se cambia y se quita acceso a quien ya veo en Equipo; el resto no existe para mí
# Veo a quien tiene algún acceso, en una unidad activa, donde puedo ver a las personas; si llevo toda la empresa, a todos. Lo decide la misma regla que en el resumen de una persona (#410).
# De quien no veo, la respuesta es el 404 `companies.not_found` de alguien que no es de la empresa, antes que las demás reglas sobre esa persona (que es el Propietario, que está saliendo), y no se escribe nada ni cuenta para el límite. Quien no gestiona personas en ninguna unidad recibe antes su 403.
# «Deshacer» vale aunque el cambio haya sacado a la persona de mi vista, solo en una unidad donde veo a las personas. Invitar por email no cambia.

  @id:companies-721-1
  Example: Dar otro acceso a alguien de mi rama
    Given soy Administrador solo de "Sede Norte" y "Ana" tiene un acceso en "Almacén Norte"
    When le doy acceso en "Oficina Norte"
    Then lo tiene, y queda en el historial

  @id:companies-721-2
  Example: Quien no tiene ningún acceso en mi rama no existe
    Given soy Administrador solo de "Sede Norte" y "Carla" solo tiene accesos en "Sede Sur"
    When pido darle acceso en "Almacén Norte"
    Then la respuesta es 404, la misma que con alguien que no es de la empresa
    And "Carla" sigue con los mismos accesos y el historial no tiene nada nuevo

  @id:companies-721-3
  Example: Quien lleva toda la empresa da acceso a cualquiera
    Given soy Administrador de toda la empresa
    When doy a "Carla" acceso en "Almacén Norte"
    Then lo tiene

  @id:companies-721-4
  Example: Deshacer devuelve a mi Equipo a quien quité de él
    Given soy Administrador solo de "Sede Norte" y "Eva" tiene un acceso en "Almacén Norte" y otro en "Sede Sur"
    When le quito el de "Almacén Norte" y pulso "Deshacer"
    Then vuelve a tenerlo y sale otra vez en mi Equipo

  @id:companies-721-5
  Example: Tampoco se dice que está saliendo
    Given soy Administrador solo de "Sede Norte" y "Carla", que solo tiene accesos en "Sede Sur", está saliendo de la empresa
    When pido darle acceso en "Almacén Norte"
    Then la respuesta es la misma 404

  @id:companies-721-6
  Example: Ni que es la Propietaria
    Given soy Administrador solo de "Sede Norte" y la Propietaria no tiene ningún acceso dentro de ella
    When pido darle, cambiarle o quitarle un acceso en "Almacén Norte"
    Then la respuesta es la misma 404
    And si soy Administrador de toda la empresa, sigue siendo el 403 de los accesos del Propietario

@issue(#413)
Rule: Dar, cambiar y quitar un acceso queda en el historial y se deshace desde su aviso
# «Dio acceso», «Cambió el rol» y «Quitó acceso», con la persona, el rol y la unidad. Se deshacen con la operación común de deshacer (#662) y con los permisos de quien lo pide: también al deshacer, el último acceso no se quita. En Empresa › Historial no llevan «Deshacer»: devolver un acceso semanas después se hace a propósito, en la ficha.
# Los tres son cambios del mismo dato, el acceso de esa persona en esa unidad: solo se deshace el último. Si después hubo otro, 409 `companies.change_superseded`.

  @id:companies-413-6
  Example: Cada cambio deja su entrada
    Given doy, cambio o quito un acceso
    Then queda en Empresa › Historial

  @id:companies-413-8
  Example: Deshacer devuelve el acceso
    Given "Ana" tiene dos accesos y le quito uno
    When pulso "Deshacer"
    Then el acceso vuelve, con el rol que tenía
    And el historial dice "Deshizo quitar un acceso"

@issue(#593)
Rule: Mi rol en Mis empresas es el de mi acceso en la empresa entera, y se pone al día al dar, cambiar o quitar ese acceso

  @id:companies-74-17
  Example: Un acceso en la raíz da el rol en Mis empresas, y quitarlo lo deja sin rol
    Given "Luis" es Lector en "Finanzas", sin acceso en la raíz, y en Mis empresas "Northwind Logistics" sale sin rol
    When le dan Administrador en la raíz
    Then su rol en Mis empresas pasa a Administrador
    And si después le quitan ese acceso, la empresa vuelve a salir sin rol
    And dar, cambiar o quitar un acceso por debajo de la raíz no cambia su rol en Mis empresas

@issue(#594)
Rule: Quitar a alguien lo deja «saliendo» y sin acceso hasta que termina la limpieza, y la limpieza solo borra lo de antes
# Mientras sale, darle o cambiarle un acceso a quien veo en Equipo responde `companies.member_leaving` antes que cualquier otra regla, también en una unidad de fuera de mi rama (que sería 404); de quien no veo no se dice que está saliendo: 404 (#721). Quitarle uno sigue las reglas de siempre.
# Si mientras la quito le dan, cambian o mueven un acceso, la baja se decide otra vez con lo nuevo: fuera de mi rama, 404 y sigue activa.

  @id:companies-74-18
  Example: Quitar a alguien corta su acceso primero y lo limpia después
    Given quitan a "Ana" de la empresa
    Then su pertenencia pasa primero a "saliendo" y su siguiente petición a la empresa responde 404
    When termina la limpieza del shard
    Then sus accesos ya no están y queda "quitada" (decisión 4)
    And si la limpieza falla a medias, se reintenta sin tocar nada más y Ana sigue sin acceso

  @id:companies-74-19
  Example: Mientras sale no se la invita; quitada, sí
    Given "Ana" está "saliendo"
    Then no se la puede invitar de nuevo
    And cuando queda "quitada", sí, con una invitación nueva (#414)

  @id:companies-74-20
  Example: La limpieza no borra los accesos creados después de quitarla
    Given la limpieza de "Ana" se reintenta cuando ya tiene accesos creados después de quitarla
    Then la limpieza solo borra los accesos creados antes y los nuevos siguen

@issue(#414)
Rule: Quien gestiona todos los accesos de una persona la quita de la empresa: queda fuera al instante, y sus otras empresas y su sesión siguen igual
# `core.members.remove`, con el tope de cambios por empresa. Nadie se quita a sí mismo (403 `companies.access_own`) ni quita al Propietario (403 `companies.access_owner`). Con algún acceso fuera de mi rama, 404, igual que quien no existe. A quien no tiene ningún acceso la quita quien administra toda la empresa.
# Si la limpieza falla, se repite una vez en la misma petición. Si vuelve a fallar, la persona ya está fuera igualmente y quien la quita no ve ningún error: la termina el cron diario, dos personas en cada pasada, elegidas al azar entre las que llevan más de 10 minutos saliendo.
# Queda en el historial como «Quitó de la empresa», con los accesos que pierde. No tiene «Deshacer»: se la vuelve a invitar. Las invitaciones que envió no cambian: son de la empresa.
# Se hace desde el botón «Quitar a Ana…», al final de la pestaña «Ficha», o desde «Quitar de la empresa…» en el menú de su fila, que abre su ficha con la pregunta. La pregunta dice lo que pasa y pide escribir ELIMINAR, en mayúsculas (DELETE en inglés); el botón «Quitar de la empresa» no se puede pulsar antes. Al quitarla se cierra la ficha, la fila se pliega y sale «Has quitado a Ana Ruiz de Northwind Logistics». Sin conexión, la pregunta sigue abierta para volver a intentarlo. Si mientras tanto alguien la quitó o le dio un acceso fuera de mi rama, se cierra y lo dice. Si a quien han quitado es a mí, solo veo «Ya no estás en …».

  @id:companies-414-1
  Example: Quitar a una persona de la empresa
    Given soy Administrador de toda la empresa y abro la ficha de "Ana"
    When pulso "Quitar a Ana…", escribo ELIMINAR y confirmo con "Quitar de la empresa"
    Then "Ana" desaparece de Equipo y no queda ninguno de sus accesos

  @id:companies-414-2
  Example: Quien tenía la empresa abierta ve que ya no está en ella
    Given "Ana" tiene la app de "Northwind Logistics" abierta
    When la quitan de la empresa
    Then su siguiente petición a esa empresa responde 404 y la app le muestra "Ya no estás en Northwind Logistics" con "Ir a mis empresas"
    And sigue entrando en sus otras empresas sin volver a iniciar sesión
    And si abre después esa dirección de nuevas, ve la misma página que con una empresa que no existe

  @id:companies-414-12
  Example: Una salida a medias la termina el cron diario
    Given la limpieza de "Ana" falló y sigue "saliendo"
    When pasa el cron diario
    Then su salida termina y se la puede volver a invitar

  @id:companies-414-3
  Example: Al propietario no lo quita nadie
    Given soy Administrador
    Then ni la ficha del propietario ni su fila ofrecen quitarlo
    And una petición que lo quita responde 403 sin cambiar nada

  @id:companies-414-4
  Example: Quien tiene un acceso fuera de mi rama no se puede quitar
    Given soy Administrador solo de "Sede Norte"
    When pido quitar a alguien que también tiene acceso en "Sede Sur"
    Then responde 404, igual que para alguien que no existe, y no cambia nada

  @id:companies-414-5
  Example: Nadie se quita a sí mismo
    Given soy Administrador y abro mi propia ficha
    Then no ofrece quitarme
    And una petición que me quita a mí mismo responde 403 sin cambiar nada

  @id:companies-414-6
  Example: Quitar a alguien queda en el historial
    Given quito a "Ana", que tiene dos accesos
    Then queda una entrada en Empresa › Historial, con los dos accesos que pierde

  @id:companies-414-7
  Example: De los accesos fuera de mi rama solo se dice que los hay
    Given soy Administrador solo de "Sede Norte" y "Ana" tiene también un acceso en "Sede Sur"
    When abro su ficha
    Then en lugar de "Quitar a Ana…" veo "Tiene accesos fuera de tu rama: quítale los de tu rama desde Accesos."
    And su fila no tiene "Quitar de la empresa…"
    And ni la pantalla ni la respuesta del servidor dicen cuántos son, dónde ni con qué rol

  @id:companies-414-10
  Example: Avisa de las invitaciones que envió y siguen pendientes
    Given "Marc" envió una invitación que sigue pendiente y otra que ya caducó
    When pulso "Quitar a Marc…" en su ficha
    Then el diálogo dice "Marc envió 1 invitación que sigue pendiente. Sigue valiendo: revísala en Equipo."
    And cuenta solo las que yo veo en Equipo
    And al quitarlo, esa invitación sigue en Equipo y se puede aceptar

  @id:companies-414-11
  Example: Sin invitaciones pendientes no dice nada de ellas
    Given "Aisha" no tiene ninguna invitación pendiente sin caducar
    When pulso "Quitar a Aisha…" en su ficha
    Then el diálogo no dice nada de invitaciones

  @id:companies-414-8
  Example: A una persona quitada se la vuelve a invitar
    Given he quitado a "Ana" de la empresa y su salida ha terminado
    When la invito otra vez con el mismo email
    Then se crea la invitación, sin el error de que ya es miembro

  @id:companies-414-9
  Example: Sus otras empresas siguen igual
    Given "Ana" tenía sesión en "Northwind Logistics" y en "Granja Sur"
    When la quitan de "Northwind Logistics"
    Then su siguiente petición a "Northwind Logistics" responde 404
    And su sesión sigue valiendo en "Granja Sur"

@issue(#592)
Rule: Cada rol permite en una unidad lo que dice la matriz aprobada, contando sus accesos en esa unidad y más arriba, y nada más

  @id:companies-74-2
  Example: Un Lector en la raíz ve todo y no puede ninguna acción del core
    Given soy Lector en la raíz
    Then veo la estructura y la app de toda la empresa
    And no puedo ninguna acción del core en ninguna unidad: la API me responde 403

  # 74-3: aquí valen sus unidades, los accesos que se ven y dar, cambiar y quitar accesos (#593).
  @id:companies-74-3
  Example: Un Administrador de una rama gestiona dentro de ella, y su propia unidad solo para las personas
    Given soy Administrador solo de "Sede Norte"
    Then veo y gestiono las personas y sus accesos de "Sede Norte", "Almacén Norte" y "Oficina Norte"
    And creo, muevo y desactivo unidades dentro de "Sede Norte", pero no "Sede Norte"
    And no cambio el nombre, el logo ni el idioma de la empresa, ni veo su historial
    And en "Sede Sur" y "Finanzas" no puedo nada de eso

@issue(#592)
Rule: Las personas y accesos fuera de mis ramas no existen para mí (404); una acción que mi rol no tiene en ninguna unidad es 403
# En las vistas previas de mover y desactivar manda primero la gestión de la unidad: sin ella, 403, porque la unidad se ve en la estructura; sus personas se miran después.

  @id:companies-74-8
  Example: Los accesos de una unidad fuera de mi rama son 404, y cambiar una unidad que veo y no gestiono es 403
    Given soy Administrador solo de "Sede Norte"
    When pido por la API los accesos de "Sede Sur"
    Then recibo 404, como si no existiera
    And si pido cambiar "Sede Sur", que veo en la estructura, recibo 403

  @id:companies-74-9
  Example: Un Miembro que pide accesos recibe 403
    Given soy Miembro en la raíz
    When pido por la API los accesos de cualquier unidad
    Then recibo 403: mi rol no puede verlos en ninguna unidad

@issue(#592)
Rule: Los accesos se leen en cada petición: uno quitado deja de valer en la siguiente, sin cerrar la sesión

  @id:companies-74-10
  Example: Un acceso quitado deja de valer en la siguiente petición
    Given soy Administrador de "Sede Norte" y tengo la app abierta
    When me quitan ese acceso
    Then mi siguiente petición que lo necesita ya no lo tiene, sin cerrar mi sesión

@issue(#592)
Rule: Los listados de personas y accesos solo traen los de mis ramas

  @id:companies-74-21
  Example: Un Administrador de una rama solo recibe las personas y accesos de su rama
    Given soy Administrador solo de "Sede Norte"
    When pido las personas o los accesos de un listado de la empresa
    Then solo vienen los de "Sede Norte" y lo que tiene dentro
    And la suite de aislamiento cubre las ramas: ningún registro de "Sede Sur" o "Finanzas" llega por ninguna ruta

@issue(#410)
Rule: Empresa › Equipo enseña a las personas con su acceso a quien puede verlas en alguna unidad; al resto no le sale en el menú y su dirección le da la 403
# `/c/<slug>/team`. La entrada sale a los propietarios y a los administradores, también a quien solo administra una unidad. La paleta de comandos, cuando exista, saca sus entradas de la misma lista que el menú.
# Columnas: Persona y Acceso, en dos líneas: la unidad arriba, con «+N» si tiene más accesos, y el rol debajo. Se enseña el rol más fuerte (Propietario, Administrador, Miembro, Lector) y, a igual rol, el de la unidad más cercana a la empresa; un acceso en la empresa entera dice «Toda la empresa». Un acceso en una unidad desactivada no cuenta.
# Orden: por nombre, sin distinguir mayúsculas ni tildes (quien no tiene nombre va por su email), o por rol. Se busca por nombre y email y se filtra por rol y por unidad (`f.unit`, que incluye lo que tiene dentro).
# Cifras y vistas: «Miembros» («Todos los miembros», la de inicio) y «Propietarios y administradores». Cuentan a todas las personas que puedo ver, sin filtros ni búsqueda. Lo que las invitaciones añaden a la lista, a las cifras y a las vistas está en sus reglas, más abajo.
# Quien ve la empresa entera ve también a los miembros sin ningún acceso activo. Una persona suspendida sigue en la empresa y sale en la lista y en las cifras; quien está saliendo o ya salió, no.
# Las tildes que no cuentan son las de las lenguas de Europa occidental y las del rumano, y también Ł, Č, Š, Ž y Ø. Otra letra se encuentra escribiéndola igual, con su mayúscula.

  @id:companies-410-1
  Example: El propietario tiene Equipo en el menú y se ve en la lista
    Given soy propietario de "Northwind Logistics"
    When abro el menú lateral
    Then veo "Equipo"
    And en Equipo mi columna "Acceso" dice "Toda la empresa" arriba y "Propietario" debajo

  @id:companies-410-2
  Example: Un Miembro no ve Equipo en el menú, y su dirección le da la 403
    Given soy Miembro de "Northwind Logistics"
    When abro el menú lateral, el menú móvil o la paleta de comandos
    Then no aparece "Equipo"
    And si escribo la URL de Equipo veo la tarjeta 403 dentro de la app

  @id:companies-410-3
  Example: Con varios accesos se ve el rol más fuerte y cuántos más hay
    Given "Ana" es Administradora en "Sede Norte" y Miembro en "Almacén Sur"
    When abro Equipo
    Then su columna "Acceso" dice "Sede Norte +1" arriba y "Administrador" debajo

  @id:companies-410-12
  Example: La búsqueda no distingue tildes ni mayúsculas
    Given "Álvaro" está en Equipo
    When busco "ALVARO"
    Then veo a "Álvaro"

@issue(#410)
Rule: La ficha de una persona en Equipo dice sus accesos, y solo eso se cambia en ella
# Cómo se cambian, en las reglas de dar, cambiar y quitar accesos (#413), más arriba; los del Propietario y los tuyos, en solo lectura.
# Va en la dirección (`?member=`), con el email bajo el nombre y en pestañas (`&pane=`), que se conservan al abrir otra persona: «Ficha» (cuándo se unió, quién la invitó y, al final, el botón para quitarla de la empresa, #414), «Accesos (N)», con los que yo veo («Dónde puede entrar y con qué rol.», los 5 primeros y «Ver N más»), e «Historial». Cada acceso dice la ruta de la unidad, sin la empresa y con su nombre en negrita («Sede Norte › **Almacén Norte**»), lo que abarca debajo y el rol a la derecha (en el móvil, debajo); igual en «Entrará con», la ficha de una invitación. «Invitado por» y las invitaciones, en las reglas de las invitaciones, más abajo.

  @id:companies-410-4
  Example: Pulsar la fila abre la ficha, sin nada que editar
    Given abro Equipo
    When hago clic en cualquier parte de la fila de "Ana"
    Then se abre su ficha con su email y cuándo se unió
    And su nombre, su foto, su email y su idioma no se pueden editar

  @id:companies-410-5
  Example: La ficha del propietario dice dónde se pasa la propiedad
    Given abro la ficha del propietario
    When voy a la pestaña "Accesos"
    Then sus accesos se ven en solo lectura
    And dice "La propiedad se pasa a otra persona desde Empresa › Ajustes"

  @id:companies-685-1
  Example: La ficha va en pestañas
    Given "Ana" tiene dos accesos y puedo ver el historial
    When abro su ficha
    Then veo las pestañas "Ficha", "Accesos (2)" e "Historial"

  @id:companies-685-3
  Example: La de una invitación pendiente no lleva pestañas
    Given hay una invitación pendiente para "luis@northwind.example"
    When abro su ficha
    Then no hay pestañas y veo la invitación y "Entrará con"

@issue(#410)
Rule: Quien solo administra una unidad ve en Equipo a las personas de su rama y solo sus accesos de ahí; el resto no existe para él
# Vale para la lista, las cifras, la búsqueda, los filtros, la ficha y la tarjeta de persona, y lo decide el servidor. Lo único que se dice de fuera es que alguien de mi rama tiene también algún acceso ahí, porque entonces no puedo quitarlo de la empresa (#414).

  @id:companies-410-6
  Example: Un Administrador de una sede ve solo a las personas de su rama
    Given soy Administrador solo de "Sede Norte"
    When abro Equipo
    Then veo solo a las personas con algún acceso en "Sede Norte" o dentro de ella, y las cifras cuentan solo esas
    And la ficha de alguien sin acceso en mi rama responde 404

  @id:companies-410-13
  Example: Ni el rol ni el «+N» de una persona cuentan sus accesos de fuera de mi rama
    Given soy Administrador solo de "Sede Norte"
    And "Eva" es Miembro en "Sede Norte" y Administradora en "Finanzas"
    When abro Equipo
    Then su columna "Acceso" dice "Sede Norte" arriba, sin «+1», y "Miembro" debajo
    And no sale al filtrar por Administrador

  @id:companies-410-14
  Example: Filtrar por una unidad de fuera de mi rama no encuentra a nadie
    Given soy Administrador solo de "Sede Norte"
    When pido Equipo filtrado por "Finanzas", por una unidad de otra empresa o por una que no existe
    Then recibo la misma lista vacía, sin saber si la unidad existe

@issue(#410)
Rule: De la ficha de una persona se va a su historial, y la ficha se cierra si la persona deja de verse
# La pestaña «Historial» solo sale a los propietarios y a los administradores de toda la empresa. «Los últimos cambios que le afectan: accesos, invitaciones y salidas.»: como en una unidad, los 5 últimos de los 30 días y «Ver todo», que abre el historial con `?about=`.
# Abrir por su dirección la ficha de alguien que no veo enseña la 404 dentro del drawer.

  @id:companies-410-7
  Example: Ver todo su historial
    Given la ficha de Aisha Bello en Equipo
    When abro la pestaña "Historial" y pulso "Ver todo"
    Then veo Empresa › Historial filtrado por Aisha Bello, y puedo quitar ese filtro

  @id:companies-685-2
  Example: Quien no puede ver el historial no tiene la pestaña
    Given no puedo ver el historial de la empresa
    When abro la ficha de "Ana", que tiene dos accesos
    Then veo solo las pestañas "Ficha" y "Accesos (2)"

  @id:companies-410-8
  Example: Quitan a la persona con su ficha abierta
    Given tengo abierta la ficha de Aisha Bello en Equipo
    And otra persona la quita de la empresa
    When la ficha vuelve a pedir sus datos y ya no la encuentra
    Then la ficha se cierra y la lista se refresca sin ella

@issue(#411)
Rule: Quien puede invitar en una unidad invita a varias personas con un rol, todas o ninguna, y obtiene un enlace para cada una
# De 1 a 50 personas por petición, cada petición con una clave propia. El email se guarda sin espacios alrededor y en minúsculas. Cada invitación caduca a los 7 días.
# worKampo no envía emails: con una persona, el recuadro «Envíalo tú» y «Descargar enlaces (CSV)»; con dos o más, solo el CSV.
# Se abre con «Invitar» en la cabecera de Equipo; `?panel=invite` abre el mismo drawer.

  @id:companies-411-1
  Example: Invitar a dos personas
    Given soy Administrador de toda la empresa y el envío de emails está desactivado
    When invito a "ana@northwind.example" y "luis@northwind.example" como Miembro en "Sede Norte"
    Then veo "2 invitaciones creadas" y "Descargar enlaces (CSV)", con el email, el rol, la unidad, el enlace y la caducidad de cada una, sin un recuadro por persona
    And los dos salen en Equipo como "Invitación pendiente"

  @id:companies-411-14
  Example: Invitar a una persona
    Given el envío de emails está desactivado
    When invito solo a "ana@northwind.example"
    Then veo el recuadro "Envíalo tú" con "Para", "Asunto" y "Mensaje", el enlace dentro del mensaje y un botón de copiar en cada uno, y además "Descargar enlaces (CSV)"

  @id:companies-411-2
  Example: Quien ya es miembro no se vuelve a invitar
    Given "ana@northwind.example" ya es miembro
    When la incluyo en una invitación
    Then ese email muestra un error y no se crea ninguna invitación hasta corregirlo
    And si hay varios emails que no se pueden invitar, cada uno muestra el suyo

  @id:companies-411-13
  Example: Quien aún está saliendo no se puede invitar
    Given "Ana" aún está saliendo de la empresa
    When la invito otra vez
    Then ese email muestra "Esta persona aún está saliendo de la empresa. Podrás invitarla de nuevo en un rato." y no se crea ninguna invitación

  @id:companies-411-18
  Example: Un email tiene una sola invitación abierta
    Given "ana@northwind.example" tiene una invitación pendiente o caducada
    When la invito otra vez
    Then se rechaza porque ya está invitada y no se crea ninguna invitación
    And después de cancelar la que tenía sí se la puede invitar

  @id:companies-411-36
  Example: Invitar a alguien que está en otra rama dice por qué no se puede, y nada más
    Given soy Administrador solo de "Sede Norte", y "luis@northwind.example" es miembro solo en "Finanzas"
    When lo invito a "Sede Norte"
    Then ese email muestra que ya está en la empresa, sin su nombre ni dónde está, y no se crea ninguna invitación
    And si aún está saliendo de la empresa o ya tiene una invitación en otra rama, dice eso
    And en Equipo sigo sin verlo

  @id:companies-411-16
  Example: Los emails se comparan sin espacios ni mayúsculas, y la petición con uno que no vale se rechaza entera
    When pido invitar a " ANA@Northwind.example " o a algo que no es un email, o el mismo email dos veces
    Then la primera se guarda como "ana@northwind.example"
    And las otras dos se rechazan sin crear ninguna invitación

  @id:companies-411-17
  Example: De 1 a 50 personas por petición
    When pido invitar a 50 personas
    Then se crean las 50
    And con ninguna o con 51 se rechaza y no se crea ninguna

  @id:companies-411-33
  Example: La misma petición repetida no invita dos veces
    Given ya invité con una petición
    When llega otra vez con la misma clave y el mismo contenido
    Then recibo las mismas invitaciones y no se crea ninguna más
    And con la misma clave y otro contenido se rechaza; sin clave, también
    And si desde entonces ya no puedo invitar en alguna de sus unidades, o está desactivada, se rechaza y no recibo ninguna

  @id:companies-411-19
  Example: Dos peticiones a la vez para el mismo email crean una sola invitación
    Given dos personas invitan a "ana@northwind.example" a la vez
    Then una la crea y la otra recibe que ya está invitada

@issue(#411)
Rule: El campo «Direcciones de email» convierte en etiqueta lo escrito solo cuando está terminado
# Enter, una coma, un punto y coma, un espacio o salir del campo. Una repetida se añade una vez; las que no valen van en rojo y el texto de debajo dice cuántas se omitirán.

  @id:companies-411-11
  Example: Escribir no añade nada
    Given el formulario "Invitar miembros" abierto
    When escribo "yo@test.example" sin pulsar nada más
    Then no se añade ninguna etiqueta
    When pulso Enter
    Then "yo@test.example" es una etiqueta y el foco sigue en el campo

  @id:companies-411-12
  Example: Pegar varias
    Given el formulario "Invitar miembros" abierto
    When pego "p1@test.example p2@test.example; p3"
    Then "p1@test.example" y "p2@test.example" son etiquetas
    And "p3" sigue escrito en el campo

@issue(#411)
Rule: Cada uno invita solo dentro de su rama y con los roles que tiene ahí; nadie invita como Propietario
# Propietarios y administradores (`core.members.invite`). Una unidad fuera de la rama, desactivada o de otra empresa no existe: 404. Un rol que no tengo ahí: 403.

  @id:companies-411-5
  Example: Un Administrador de una sede invita solo en su sede
    Given soy Administrador solo de "Sede Norte"
    When invito
    Then en "Dónde" solo puedo elegir "Sede Norte" o lo que tiene dentro, y en "Rol" solo los roles que tengo ahí
    And una petición que invita en otra sede responde 404, y una con un rol que no tengo ahí, 403

  @id:companies-411-21
  Example: Nadie invita como Propietario
    Given soy propietario
    When pido invitar a alguien como Propietario
    Then se rechaza con 403 y no se crea ninguna invitación

  @id:companies-411-34
  Example: Una unidad desactivada o de otra empresa no admite invitaciones
    When pido invitar en una unidad desactivada, de otra empresa o que no existe
    Then responde 404 y no se crea ninguna invitación

  @id:companies-411-20
  Example: Quien no administra ninguna unidad no invita ni ve invitaciones
    Given soy Miembro o Lector
    When pido crear, ver, renovar o cancelar una invitación
    Then responde 403 y no cambia nada

  @id:companies-411-22
  Example: Las invitaciones de otra empresa no existen en esta
    Given otra empresa tiene una invitación
    When la pido, la renuevo o la cancelo desde la mía, o miro mi Equipo
    Then responde como si no existiera y no cambia nada en la otra

@issue(#411)
Rule: Las invitaciones pendientes y caducadas salen en Equipo junto a las personas, con su estado y cuánto les queda
# Insignia: «Caduca en N días» (info), «Caduca pronto» los dos últimos días (warn) y «Caducada» (neg). Filtro y orden «Estado», vistas «Invitaciones pendientes» y «Miembros activos» y la cifra «Invitaciones pendientes», que cuenta las pendientes y las caducadas. Las cifras por rol cuentan también las invitaciones, con el rol que tendrán.

  @id:companies-411-23
  Example: La lista, sus filtros y sus cifras traen personas e invitaciones
    Given hay personas en la empresa e invitaciones pendientes
    When abro Equipo, lo ordeno, lo pagino, busco por email o filtro por estado, rol o unidad
    Then las invitaciones salen como las personas, por su email, su rol y su unidad, y las cifras las cuentan

  @id:companies-411-8
  Example: Una invitación caducada se renueva
    Given la invitación de "ana@northwind.example" se creó hace 8 días
    Then su fila sigue en Equipo con "Caducada" y su enlace no vale
    When elijo "Renovar enlace"
    Then pasa a "Caduca en 7 días" con un enlace nuevo

  @id:companies-411-35
  Example: La ficha de una invitación vuelve a dar su enlace
    Given hay una invitación pendiente
    When abro su ficha
    Then veo "Invitado por", cuándo, la caducidad, sus accesos y el mismo enlace para copiarlo

  @id:companies-411-24
  Example: Un Administrador de una rama solo ve las invitaciones de su rama y sus accesos de ahí
    Given soy Administrador solo de "Sede Norte"
    When abro Equipo o la ficha de una invitación
    Then no existen para mí las invitaciones sin ningún acceso en mi rama
    And de las demás no veo los accesos de fuera, ni en la lista, ni en las cifras, ni al filtrar

  @id:companies-411-25
  Example: No se dice quién invitó a quien no puede ver a esa persona
    Given soy Administrador solo de "Sede Norte" y me falta acceso para ver a quien invitó
    When miro la invitación o la ficha de quien la aceptó
    Then no sale quién la invitó

  @id:companies-411-15
  Example: La ficha de quien ya se unió dice quién la invitó
    Given "Marta" invitó a "Ana" y Ana aceptó la invitación
    When abro la ficha de Ana en Equipo
    Then veo cuándo se unió y "Invitado por Marta"
    And quien entró sin invitación no lleva esa línea
    And si a Ana la invitaron dos veces cuenta la última, y si quien la envió ya no está en la empresa tampoco sale esa línea

@issue(#411)
Rule: «Renovar enlace» anula el anterior y cancelar quita la invitación
# Renovar y cancelar piden todos los accesos de la invitación dentro de mi rama. Cancelar va en la fila y en la ficha, no en lote. La espera entre dos renovaciones de una invitación es el periodo de todos los límites. Renovar y cancelar tienen cada uno su propia cuenta de cambios de la empresa.
# En lote solo se renuevan las invitaciones; sin ninguna en la selección, «Ninguna de las seleccionadas es una invitación pendiente.» y no se hace nada. Sin conexión, «Sin conexión: no se ha renovado nada.».

  @id:companies-411-3
  Example: Renovar el enlace
    Given hay una invitación pendiente para "ana@northwind.example"
    When elijo "Renovar enlace" en su fila
    Then obtengo un enlace nuevo y el anterior deja de valer

  @id:companies-411-4
  Example: Cancelar la invitación
    Given hay una invitación pendiente para "ana@northwind.example"
    When la cancelo
    Then desaparece de Equipo y su enlace deja de valer

  @id:companies-411-9
  Example: Renovar en lote renueva solo las invitaciones
    Given marco a "ana@northwind.example", invitación pendiente, y a una persona activa
    When elijo "Renovar enlace" en la barra de las marcadas
    Then solo se renueva la invitación de "ana@northwind.example"
    And la barra no ofrece cancelar

  @id:companies-411-10
  Example: Renovar dos veces seguidas
    Given acabo de renovar la invitación de "ana@northwind.example"
    When la renuevo otra vez enseguida
    Then veo "No se ha podido renovar: ya se renovó hace poco." y su enlace no cambia

  @id:companies-411-27
  Example: Dos renovaciones a la vez hacen una
    Given dos personas renuevan la misma invitación a la vez
    Then una obtiene el enlace nuevo y la otra recibe que ya se renovó hace poco

  @id:companies-411-26
  Example: Solo se renueva y se cancela lo que está entero en mi rama
    Given soy Administrador solo de "Sede Norte" y una invitación tiene además un acceso en "Finanzas"
    When pido renovarla o cancelarla
    Then responde 404 y no cambia

  @id:companies-411-28
  Example: Una invitación cancelada o aceptada ya no existe
    When pido ver, renovar o cancelar una invitación cancelada o aceptada
    Then responde 404 y no cambia nada

@issue(#692)
Rule: Los accesos de una invitación pendiente se dan, cambian y quitan sin cancelarla, y su enlace sigue siendo el mismo
# Con las reglas de los accesos de una persona (#413): uno por unidad (otro rol ahí lo cambia), el último no se quita y se cuenta entre todos, también los que no ve quien lo pide; uno en una unidad desactivada no cuenta. El límite de cambios es el mismo. Nadie gana ni pierde nada hasta que se acepta.
# Una caducada se renueva antes: 409 `companies.invitation_expired`. Una aceptada o cancelada, 409 `companies.invitation_invalid`. Se comprueba en la misma escritura.
# «Deshacer» es la operación común (#662), solo desde el aviso: si después hubo otro cambio en ese acceso, o la invitación ya no está pendiente, 409 `companies.change_superseded`.
# Quitar el último, también al deshacer, responde 409 `companies.invitation_last_access`: «Necesita al menos un acceso. Para no invitarle, cancela la invitación.»

  @id:companies-692-1
  Example: Dar otro acceso a quien está invitado
    Given hay una invitación pendiente para "luis@northwind.example", Miembro en "Sede Norte"
    When le doy acceso de Lector en "Almacén Sur" y guardo el bloque
    Then "Entrará con" muestra los dos al momento, sin botón "Guardar" en la ficha, y sale un aviso con "Deshacer"
    And su enlace es el mismo

  @id:companies-692-2
  Example: Deshacer devuelve el acceso a la invitación
    Given la invitación de "luis@northwind.example" tiene dos accesos
    When quito uno con su ✕ y pulso "Deshacer"
    Then el acceso vuelve

  @id:companies-692-3
  Example: El único acceso de una invitación no se quita
    Given la invitación de "luis@northwind.example" tiene un solo acceso
    Then no se puede quitar, y una petición que lo quita falla sin cambiar nada

  @id:companies-692-4
  Example: Solo en mi rama y con mis roles, también en una invitación
    Given soy Administrador solo de "Sede Norte"
    When cambio los accesos de una invitación
    Then solo puedo elegir mi rama y mis roles
    And una petición fuera de mi rama responde 404, y una con un rol que no tengo ahí, 403

  @id:companies-692-5
  Example: Se entra con los accesos que haya al aceptar
    Given he cambiado a Lector el rol de la invitación de "luis@northwind.example" en "Sede Norte"
    When Luis la acepta
    Then entra como Lector en "Sede Norte"

  @id:companies-692-6
  Example: Una invitación que ya no está pendiente no cambia
    Given tengo abierta la ficha de una invitación que acaban de aceptar
    When cambio un acceso
    Then no se guarda y la ficha dice que ya no está pendiente

  @id:companies-692-7
  Example: Cada cambio queda en el historial, sobre la invitación
    Given cambio un acceso de una invitación
    Then queda en Empresa › Historial

  @id:companies-692-8
  Example: Quien acepta ve todos los accesos y entra con ellos
    Given la invitación de "luis@northwind.example" tiene dos accesos
    When Luis abre el enlace
    Then ve los dos, cada uno con su rol, y al aceptar entra con ambos

  @id:companies-692-9
  Example: Una invitación caducada solo se lee hasta renovarla
    Given la invitación de "luis@northwind.example" ha caducado
    When abro su ficha
    Then veo "Entrará con" sin nada que cambiar, y dice que renueve el enlace

@issue(#411)
Rule: El enlace de invitación es secreto y no dice de qué empresa es
# `/invite/<token>`. Solo lo dan crear, ver y renovar; nunca la lista, el historial, un error ni un log.

  @id:companies-411-29
  Example: El enlace no aparece fuera de la invitación
    Given hay invitaciones pendientes
    When miro Equipo, el historial o un error
    Then en ninguno está el enlace ni su token

  @id:companies-411-30
  Example: El enlace no dice el nombre ni la dirección de la empresa
    When invito a alguien
    Then su enlace no lleva el nombre ni la dirección de la empresa

@issue(#411)
Rule: Invitar, renovar y cancelar quedan en el historial de la empresa, y no se deshacen
# Una entrada por invitación, sobre la persona invitada, nombrada por su email. Con el rol y la unidad al invitar y, al revés, al cancelar; renovar no cambia nada más que el enlace.

  @id:companies-411-6
  Example: Quién, a quién, con qué acceso y cuándo
    Given invito, renuevo o cancelo una invitación
    Then queda en Empresa › Historial quién lo hizo, a quién, con qué acceso y cuándo
    And una petición rechazada no deja ninguna entrada

  @id:companies-411-32
  Example: No se deshacen
    Given una entrada de invitar, renovar o cancelar
    Then no se puede deshacer: se arregla cancelando, renovando o invitando otra vez

@issue(#411)
Rule: Una empresa invita como mucho a un número de personas por periodo
# El umbral está en una variable de entorno. Cuenta personas, no peticiones, también las canceladas. Renovar no cuenta. Se mira antes que los emails. Las peticiones rechazadas por sus emails tienen su propia cuenta, con el mismo umbral.

  @id:companies-411-7
  Example: Límite de invitaciones
    Given la empresa ha llegado al límite de invitaciones del periodo
    When invito
    Then veo un aviso con la cantidad y el periodo del límite y no se crea ninguna invitación
    And las direcciones escritas siguen ahí

  @id:companies-411-37
  Example: Las peticiones rechazadas por sus emails también tienen un límite
    Given en este periodo se ha rechazado el máximo de peticiones por invitar a quien ya está en la empresa o ya tiene invitación
    When pido otra vez invitar a uno de ellos
    Then se rechaza por demasiados cambios y no se crea ninguna invitación
    And puedo seguir invitando a otras personas, renovando y cancelando

  @id:companies-411-38
  Example: Los límites se dicen solo al pasarlos
    Given el formulario "Invitar miembros" abierto
    When las direcciones escritas no pasan ningún límite
    Then no se nombra ningún límite
    When pasan el límite de la empresa
    Then veo su cantidad y su periodo, cuántas quedan y cuántas sobran (en singular si es una), y no puedo crear las invitaciones
    And si solo pasan el máximo de una petición, veo ese máximo y cuántas sobran
    And si pasan los dos, se dice el de la empresa
    When quito las que sobran
    Then vuelve el texto normal y puedo crearlas, sin perder nada de lo escrito

@issue(#412)
Rule: Solo entra quien acepta con el email invitado y tiene nombre, con los accesos de la invitación
# `/invite/<token>`, sin sesión: «Aceptar y continuar», el código y dentro. Quien viene del código entra sin pulsar otra vez, solo si pulsó en esa misma pestaña. Con sesión: «Aceptar invitación». Nunca pasa por el selector de empresas.
# «Un último paso» pide el nombre a quien no lo tiene, sea su cuenta nueva o no. Hasta que lo da, la invitación sigue pendiente.
# Al entrar, el aviso «Ya estás en Northwind Logistics como Miembro en Almacén Norte.»; con varios accesos, solo la empresa. La invitación queda usada y su enlace se borra. Aceptar otra vez termina lo que faltara y no duplica nada.
# Con varios accesos vale mientras le quede una unidad activa, y se entra con los de esas.

  @id:companies-412-1
  Example: Sin cuenta
    Given "ana@northwind.example" no tiene cuenta y tiene un enlace válido
    When lo abre, elige "Aceptar y continuar", escribe el código y da su nombre en "Un último paso"
    Then entra directamente en "Northwind Logistics", con un aviso, y tiene los accesos de la invitación

  @id:companies-412-2
  Example: Con cuenta y sin sesión
    Given "ana@northwind.example" ya tiene cuenta con su nombre y no tiene sesión
    When elige "Aceptar y continuar" y escribe el código
    Then entra directamente en "Northwind Logistics", sin pasar por el selector de empresas

  @id:companies-412-3
  Example: Con sesión
    Given tengo sesión como "ana@northwind.example"
    When abro su enlace y elijo "Aceptar invitación"
    Then entro en "Northwind Logistics" y se añade a mis empresas

  @id:companies-412-17
  Example: Con cuenta, pero sin nombre
    Given "ana@northwind.example" ya tiene cuenta, pero sin nombre
    When acepta la invitación
    Then pasa por "Un último paso" antes de entrar

  @id:companies-412-11
  Example: «Un último paso» a medias
    Given "ana@northwind.example" entra con el código y cierra la página en "Un último paso"
    When abre el enlace otra vez
    Then vuelve a "Un último paso" y la invitación sigue pendiente en Equipo

  @id:companies-412-14
  Example: Abrir el enlace no acepta
    Given tengo sesión como "ana@northwind.example" y un enlace válido para ese email
    When solo abro el enlace
    Then la invitación sigue pendiente en Equipo hasta que pulso "Aceptar invitación"

  @id:companies-412-4
  Example: Con la sesión de otro email
    Given tengo sesión como "ana.garcia@example.com"
    When abro un enlace para "ana@northwind.example"
    Then veo "Esta invitación es para otro email" y no se crea ninguna membresía
    And "Entrar con ana@northwind.example" cierra mi sesión y abre la entrada con ese email escrito y la vuelta a la invitación
    And "Seguir como ana.garcia@example.com" me lleva a mis empresas y no toca la invitación

  @id:companies-412-13
  Example: Quien invitó ya no está
    Given "Marc" invitó a "ana@northwind.example" y después lo quitaron de la empresa, o ya no tiene un rol con el que invitar
    When "ana@northwind.example" abre el enlace y acepta
    Then entra en "Northwind Logistics" con los accesos de la invitación
    And si Marc ya no está en la empresa, la página no lo nombra: dice la empresa

@issue(#412)
Rule: Un enlace que no sirve dice qué ha pasado, y no enseña más de lo necesario
# Caduca, con sesión o sin ella y también en «Un último paso»: «La invitación caduca el 14 dic 2026» o, los dos últimos días, la insignia «Caduca mañana, 9 dic»; si queda menos de un día, con la hora: «Caduca hoy, 9 dic, 18:00». El año sale si no es el actual.
# Usado, cancelado, renovado o sin ninguna unidad activa: «Esta invitación ya no es válida», sin nombrar la empresa. Incompleto, inventado o de una empresa suspendida o borrada: «Este enlace no funciona». Se comprueba al abrir y otra vez al aceptar.
# De quien invitó sale el nombre, nunca su email.

  @id:companies-412-5
  Example: Ya soy de la empresa
    Given ya soy miembro de "Northwind Logistics"
    When abro un enlace suyo para mi email, valga o no
    Then veo "Ya estás en Northwind Logistics" y mis accesos no cambian

  @id:companies-412-6
  Example: Caducado, cancelado o usado
    Given un enlace caducado, cancelado o ya usado
    When lo abro
    Then veo "Esta invitación ha caducado" o "Esta invitación ya no es válida", y no entro en la empresa

  @id:companies-412-12
  Example: Caducada, con el nombre de quien invitó
    Given la invitación de "ana@northwind.example" ha caducado
    When abre el enlace
    Then ve "Esta invitación ha caducado", el nombre de quien la invitó y ningún email suyo

  @id:companies-412-9
  Example: El enlace anterior a una renovación
    Given la invitación de "ana@northwind.example" se renovó
    When abre el enlace anterior
    Then ve "Esta invitación ya no es válida" y no entra en la empresa

  @id:companies-412-10
  Example: Su unidad se ha desactivado
    Given la unidad "Almacén Norte", la única de la invitación, se ha desactivado
    When "ana@northwind.example" abre el enlace o acepta
    Then ve "Esta invitación ya no es válida" y no se crea ninguna membresía

  @id:companies-412-16
  Example: Ya aceptada y sin sesión
    Given "ana@northwind.example" ya aceptó su invitación y no tiene sesión
    When abre otra vez el enlace
    Then ve "Esta invitación ya no es válida" y "Si ya la aceptaste, entra en worKampo." con "Entrar en worKampo"

  @id:companies-412-7
  Example: Incompleto o inventado
    Given un enlace incompleto o inventado
    When lo abro
    Then veo "Este enlace no funciona" y la página no nombra ninguna empresa

@issue(#412)
Rule: El enlace no sale de la página de la invitación, y aceptar queda en el historial
# La API recibe el enlace en el cuerpo de la petición, no en la dirección. Tampoco al entrar con Google: el enlace se queda en la pestaña y la página lo recupera a la vuelta, también si Google da un error y se prueba otra vez. La entrada «Aceptó la invitación» es de Equipo, con el rol y la unidad, y no se deshace.

  @id:companies-412-8
  Example: Ni otras webs, ni cachés, ni buscadores
    Given abro un enlace de invitación
    Then la respuesta lleva "Referrer-Policy: no-referrer", "Cache-Control: no-store" y "X-Robots-Tag: noindex"
    And al aceptar queda en Empresa › Historial

  @id:companies-412-15
  Example: Un error no lleva el enlace
    Given se produce un error al abrir o aceptar una invitación
    Then lo que llega al control de errores no contiene el enlace

@issue(#75)
Rule: Cada cambio de la estructura guarda con él su entrada en el historial de la empresa: quién, qué, en qué unidades y cuándo; sin cambio no hay entrada
# Una entrada toca la unidad que cambia y todas las que tiene por encima en ese momento, con el nombre que tienen al quedar guardado el cambio.

  @id:companies-75-1
  Example: Un cambio y su entrada se guardan juntos
    Given "Luis" renombra "Almacén Norte" a "Almacén Norte 2"
    Then en el historial queda la entrada «Renombró la unidad» con "Luis", la unidad y «Nombre: Almacén Norte → Almacén Norte 2»
    And si el cambio falla, no queda ninguna entrada; y si la entrada no se puede guardar, tampoco queda el cambio

  @id:companies-75-2
  Example: Los cambios de la estructura tienen su entrada
    Given "Almacén Sur" está desactivado
    When "Luis" lo renombra a "Almacén Sur 2" y después lo reactiva
    Then quedan las entradas «Renombró la unidad», con el nombre antes y después, y «Reactivó la unidad»
    And crear una unidad y cambiar su tipo dejan también la suya

  @id:companies-75-3
  Example: Sin cambio no hay entrada
    Given "Luis" renombra "Almacén Sur" con el nombre que ya tiene
    Then no queda ninguna entrada nueva
    And tampoco si el cambio se rechaza, si otra persona ya lo hizo o si la misma petición llega repetida

  @id:companies-75-4
  Example: Mover una unidad guarda de dónde a dónde y quién gana o pierde el acceso
    Given "Luis" mueve "Almacén Norte" de "Sede Norte" a "Sede Sur"
    Then la entrada dice el lugar anterior y el nuevo, y toca la unidad, los dos lugares y todo lo que tienen por encima
    And dice quién pierde y quién gana el acceso, con su rol, igual que lo enseñó el diálogo

  @id:companies-75-5
  Example: Desactivar una unidad guarda todo lo que se apaga y quién se queda sin acceso
    Given "Luis" desactiva "Sede Norte", con "Almacén Norte" y "Oficina Norte" dentro
    Then queda una sola entrada, que toca las tres unidades y la empresa
    And dice quién pierde el acceso que tenía solo ahí, con su rol
    And al reactivar "Sede Norte", su entrada dice quién lo recupera

@issue(#75)
Rule: El historial empieza al crear la empresa, una sola vez, y las entradas de una misma petición van juntas

  @id:companies-75-6
  Example: El historial empieza al crear la empresa
    Given "Ana" crea la empresa "Northwind"
    Then sus dos primeras entradas son «empresa creada» y «propietario asignado», con "Ana"

  @id:companies-75-7
  Example: Las entradas de una misma petición van juntas
    Given "Ana" crea la empresa "Northwind"
    Then sus dos entradas llevan el mismo id de petición
    And las de otra petición llevan otro

  @id:companies-75-8
  Example: Reintentar la creación no repite sus entradas
    Given la petición de "Ana" de crear "Northwind" llega dos veces, o falla a medias y se reintenta
    Then su historial tiene una sola «empresa creada» y un solo «propietario asignado»

@issue(#75)
Rule: El historial identifica a las personas por su cuenta, sin guardar su nombre ni su correo, y solo contiene lo de su empresa

  @id:companies-75-9
  Example: Ninguna entrada guarda datos personales
    Given en "Northwind" se crean, renombran, mueven, desactivan y reactivan unidades con personas dentro
    Then ninguna entrada contiene el nombre ni el correo de nadie, solo el identificador de su cuenta
    And de cada unidad sí guarda el nombre que tenía en ese momento

  @id:companies-75-10
  Example: El historial de una empresa no lleva nada de otra
    Given "Northwind" y otra empresa cambian su estructura
    Then cada historial solo tiene sus propios cambios y sus propias unidades
    And pedir desde una empresa un cambio en una unidad de la otra no deja entrada en ninguna

@issue(#75)
Rule: Una empresa tiene un límite de cambios seguidos en su estructura: crear, renombrar, cambiar el tipo, mover, desactivar y reactivar unidades cuentan juntos, los haga quien los haga
# Holgado: montar a mano una estructura grande no lo alcanza. El valor es de cada entorno, el mismo para todas las
# áreas de la empresa; cada área lleva su propia cuenta, así que una no frena a otra. Hoy la estructura es la única.
# Se cuenta justo antes de escribir: dos peticiones iguales a la vez pueden contar las dos, aunque solo una cambie algo.

  @id:companies-75-11
  Example: Al pasar el límite no cambia nada
    Given "Northwind" ha llegado a su límite de cambios
    When "Luis" crea, renombra, cambia de tipo, mueve, desactiva o reactiva una unidad
    Then ve "Demasiados cambios seguidos. Espera un poco antes de hacer otro."
    And la estructura queda como estaba y el historial no tiene ninguna entrada más
    And las demás empresas siguen cambiando la suya

  @id:companies-75-12
  Example: Lo que no llega a cambiar la estructura no cuenta para el límite
    Given alguien sin permiso pide un cambio, la misma creación se repite, el nombre ya está cogido, se guarda el mismo nombre o tipo, o se reactiva una unidad con la de encima desactivada
    Then el límite de cambios de "Northwind" sigue igual

@issue(#595)
Rule: El historial de la empresa lo leen los propietarios y los administradores de toda la empresa, y nadie lo cambia
# Hace falta el acceso en la raíz: quien no lo tiene recibe 403 pida lo que pida, también con filtros mal escritos.

  @id:companies-595-1
  Example: Quien solo administra una sede no ve el historial
    Given soy Administrador solo de "Sede Norte"
    When pido el historial por la API
    Then recibo 403, como un Miembro o un Lector
    And un Administrador de toda la empresa recibe los cambios de todas las sedes

  @id:companies-595-2
  Example: Nadie edita ni borra una entrada
    Given una entrada del historial
    Then la API no tiene ninguna ruta para cambiarla ni borrarla

@issue(#595)
Rule: Cada entrada dice quién fue y si sigue en la empresa, sin su correo; del soporte solo dice que fue el soporte
# Una persona suspendida sigue en la empresa. «Cuenta eliminada» y «Soporte de worKampo» los escribe quien enseña el historial, en su idioma: la API dice solo que la cuenta ya no existe o que fue el soporte.

  @id:companies-595-3
  Example: Las entradas guardan ids, no datos de personas
    Given "Lucía" quitó a "Pablo Ruiz" de la empresa y después "Pablo Ruiz" eliminó su cuenta
    Then la entrada no guarda el nombre ni el correo de "Pablo Ruiz"
    And al leer el historial sale «Cuenta eliminada» en su lugar

  @id:companies-595-4
  Example: Quien salió de la empresa sale con su nombre
    Given "Lucía" quitó a "Pablo Ruiz" de la empresa y "Pablo Ruiz" conserva su cuenta
    When un administrador de toda la empresa pide el historial
    Then la entrada dice "Pablo Ruiz" y que ya no está en la empresa

  @id:companies-595-5
  Example: El soporte llega sin nombre ni motivo
    Given el soporte entró en la empresa con un motivo
    When un administrador de toda la empresa pide el historial por la API
    Then esa entrada llega como «Soporte de worKampo», en su sitio por fecha, sin la persona ni el motivo
    And filtrar «Quién» por esa persona no la encuentra; por el soporte, sí

@issue(#595)
Rule: El historial se lee por fecha, de 50 en 50 y sin total, y sus filtros se combinan
# Sin elegir periodo, los últimos 30 días. Varios valores de un filtro suman; filtros distintos se cumplen todos. Un valor que no existe no devuelve nada; un filtro, una fecha, un orden o un cursor mal escritos se rechazan. Cada filtro admite como mucho 100 valores; con más, se rechaza. Filtrar «Dónde» por unidades deja fuera las entradas del soporte, salvo que entre las elegidas esté «Toda la empresa».

  @id:companies-595-6
  Example: Filtrar y seguir por cursor, sin total
    Given más de 50 cambios sobre "Aisha Bello" en los últimos 30 días
    When pido el historial filtrado por «Sobre: Aisha Bello»
    Then recibo los 50 más recientes y un cursor para los siguientes, sin un total

  @id:companies-595-7
  Example: Del más reciente al más antiguo, o al revés
    Given varios cambios, algunos en el mismo instante
    When pido el historial, y después lo pido del más antiguo al más reciente
    Then el segundo trae los mismos cambios en el orden contrario
    And al seguir por el cursor, en los dos sentidos, ninguno falta ni se repite

  @id:companies-595-8
  Example: Una entrada que toca varias unidades
    Given "Jonas" quita de la empresa a "Pablo Ruiz", con accesos en "Sede Norte" y en "Sede Sur"
    When un administrador de toda la empresa filtra «Dónde: Sede Sur»
    Then recibe esa entrada
    And también la recibe al filtrar «Dónde: Sede Norte»

  @id:companies-595-9
  Example: Varios filtros a la vez
    Given cambios de "Lucía" y de "Marc" en "Sede Norte" y en "Sede Sur" en los últimos 30 días
    When pido el historial con «Quién: Lucía, Marc», «Área: Equipo» y «Dónde: Sede Norte»
    Then recibo solo los cambios de Equipo de esas dos personas en "Sede Norte" y lo que tiene dentro, del más reciente al más antiguo

@issue(#462)
Rule: La página Historial enseña los cambios en una tabla por fecha, que carga de 50 en 50 sin decir el total
# Empresa › Historial (`/c/<slug>/history`). Columnas: Cuándo, Quién, Acción, Sobre y Dónde; Área es opcional y empieza oculta.
# Dónde: si la entrada toca varias unidades, la primera y «+N», con las demás en el tooltip. El soporte sale con la insignia ámbar «Soporte de worKampo», sin la persona ni el motivo.
# Cuándo: la fecha corta («Ayer, 09:30»), con la fecha y hora exactas en el tooltip. Solo se ordena por fecha, y empieza por lo más reciente.
# Debajo, lo cargado y el periodo («50 cambios · últimos 30 días»), nunca un total, «Filas: 25 | 50 | 100» y «Cargar más». Al final: «No hay más cambios en los últimos 30 días» y «Ampliar a 90 días».
# Sin cambios en 30 días: «No hay cambios en los últimos 30 días», que puede haber anteriores, y «Ampliar a 90 días». Sin cambios tampoco en 90: «No hay cambios en los últimos 90 días», que puede haberlos anteriores pero la página enseña los últimos 90 días, sin botón.
# Cambiar el orden, las filas por carga o el periodo vuelve a empezar desde arriba, con la primera carga.
# El periodo, como los demás filtros, va en la dirección desde #597 (`f.period`); sin él son 30 días. También van en la dirección el orden, las filas y las columnas.
# Solo lectura.

  @id:companies-462-1
  Example: Cargar más, sin total
    Given más de 50 cambios en los últimos 30 días
    When abro Empresa › Historial
    Then veo los 50 más recientes y «Cargar más», sin un total exacto
    When pulso «Cargar más»
    Then los anteriores se añaden debajo de esos 50
    And al llegar al final ya no está «Cargar más»

@issue(#462)
Rule: La página Historial y su entrada en el menú son de los propietarios y de los administradores de toda la empresa
# La entrada «Historial» está en la sección «Empresa». Sin acceso en la raíz, la dirección enseña «No tienes acceso a esto» (Error 403).

  @id:companies-462-2
  Example: Quien solo administra una sede no tiene el Historial
    Given soy Administrador solo de "Sede Norte"
    Then el menú no lleva «Historial»
    And si abro su dirección, veo la página «Sin acceso»

  @id:companies-462-3
  Example: Un Miembro o un Lector no abre el Historial
    Given soy Miembro, o Lector
    When abro la dirección de Empresa › Historial
    Then veo la página «Sin acceso»

@issue(#617)
Rule: Cada cambio se abre en una ficha de solo lectura, que dice quién, sobre qué, dónde, qué cambió y a quién afecta
# Se abre al pulsar la fila, que queda marcada, o la acción, y va en la dirección (`?entry=`), así que se puede compartir. El título es la acción.
# Cuándo: la fecha y hora exactas, con el tiempo que ha pasado en el tooltip. Dónde: la ruta entera de cada unidad que toca, sin «Toda la empresa» delante, con los nombres y la ruta de entonces (las entradas escritas antes de guardar la ruta, en el orden del árbol de hoy); «Toda la empresa» si es la empresa entera.
# Qué cambió: cada dato con su valor anterior y el nuevo, dibujados como en su pantalla (rol, estado, tipo de unidad traducido, unidad, persona o texto); «—» si ya no hay, y solo el nuevo si no había.
# Consecuencias: las personas que ganan o pierden acceso, con su rol, en verde o en rojo. Sin cambios o sin consecuencias, su apartado no sale.
# «Parte del mismo cambio»: las otras entradas de la misma petición, como mucho las 20 más recientes; la fila entera de cada una abre su ficha.
# ↑ ↓ y las teclas K y J pasan a la entrada anterior y a la siguiente de la lista cargada sin cerrar la ficha. Las teclas no hacen nada mientras se escribe en un campo.

  @id:companies-596-1
  Example: Abrir la ficha de un cambio
    Given "Lucía" movió "Almacén Sur" de la raíz de la empresa a "Sede Sur", donde "Nora Puig" es Lectora
    When abro Empresa › Historial y pulso esa fila
    Then la fila queda marcada y se abre su ficha
    And veo «Dentro de: Toda la empresa → Sede Sur» y que «Nora Puig» gana acceso como Lector

  @id:companies-596-2
  Example: Una entrada con varias unidades
    Given "Jonas" quitó a "Pablo Ruiz" de la empresa, con accesos en "Finanzas" y en "Almacén Norte", dentro de "Sede Norte"
    When abro Empresa › Historial
    Then su fila dice «Finanzas +1»
    And su ficha muestra las dos rutas: «Finanzas» y «Sede Norte › Almacén Norte»

  @id:companies-596-3
  Example: Pasar de una entrada a otra sin cerrar la ficha
    Given la ficha de un cambio abierta, con otro más antiguo debajo en la lista
    When pulso J, o la flecha hacia abajo
    Then la ficha enseña el cambio siguiente y su fila es la marcada
    And con K, o la flecha hacia arriba, vuelvo al anterior

  @id:companies-685-6
  Example: Abrir otro cambio de la misma operación
    Given la ficha de un cambio con otros de la misma operación
    When pulso cualquier punto de la fila de uno de ellos
    Then se abre la ficha de ese cambio

@issue(#646)
Rule: La ficha enseña la ruta que tenía cada unidad al escribir la entrada, aunque después cambie el árbol
# Cada entrada guarda la ruta de cada unidad tal como queda con el cambio: un movimiento guarda la de destino. Si toca varias, su orden en la ficha también es el de entonces.
# Las entradas escritas antes no la tienen guardada y siguen saliendo en el orden del árbol de hoy.

  @id:companies-646-1
  Example: Cambiar el orden del árbol no cambia la ruta de un cambio anterior
    Given "Almacén" está en "Sede Norte › Planta 1"
    And se le cambia el nombre a "Almacén Norte"
    When después "Planta 1" pasa a colgar de la empresa y "Sede Norte" pasa dentro de "Planta 1"
    Then la ficha de aquel cambio sigue mostrando «Sede Norte › Planta 1 › Almacén Norte»

  @id:companies-646-2
  Example: Una entrada con varias unidades conserva sus rutas
    Given se desactiva "Sede Norte" con "Almacén" dentro
    When después se reactivan y "Almacén" se mueve a "Sede Sur"
    Then la ficha de la desactivación sigue mostrando «Sede Norte» y «Sede Norte › Almacén»

  @id:companies-646-3
  Example: Un movimiento muestra la ruta de destino
    Given "Almacén" está en "Sede Norte"
    When se mueve a "Sede Sur"
    Then la ficha del movimiento muestra «Sede Sur › Almacén»
    And el cambio dice que venía de "Sede Norte"

  @id:companies-646-4
  Example: Una entrada sin ruta guardada sale como hasta ahora
    Given una entrada escrita antes de este cambio, sin ruta guardada
    When abro su ficha
    Then su ruta sale ordenada con el árbol de hoy

@issue(#596)
Rule: La ficha de una acción del soporte no dice quién fue ni por qué
# Dice que la hizo el soporte de worKampo y que quién y por qué constan en el soporte. Las otras acciones de esa misma visita salen en «Del mismo acceso del soporte».

  @id:companies-596-4
  Example: El soporte, sin nombre ni motivo
    Given el soporte entró en la empresa para ver, con un motivo
    When abro su ficha
    Then su fila y su ficha dicen «Soporte de worKampo»
    And ni la ficha ni la API dicen quién fue ni el motivo

@issue(#596)
Rule: Un enlace a una entrada que no existe, o que es de otra empresa, enseña el 404 en la ficha
# Las dos respuestas son iguales. Quien no puede leer el historial recibe 403 exista o no la entrada.

  @id:companies-596-5
  Example: Un enlace a una entrada que no existe o es de otra empresa
    Given soy Administrador de toda la empresa
    When abro un enlace a una entrada que no existe, o a una de otra empresa
    Then la ficha muestra que no existe (404)

@issue(#410)
Rule: El avatar de una persona abre su tarjeta de resumen
# En «Quién» y «Sobre», en la tabla y en la ficha, y en «Consecuencias»: al pasar el ratón, con un clic o con el teclado. Esc la cierra y devuelve el foco.
# Nombre, sus roles y dónde, estado (Activo o Desactivado) y su email con copiar. El email y los roles solo llegan a quien puede ver a esa persona, y solo los de quien sigue en la empresa: quien solo administra una unidad los recibe de las personas de su rama, con los roles que tienen en ella.
# «Ver en Equipo» abre su ficha en Empresa › Equipo; no sale en la de quien ya no está.
# Las unidades y la empresa no llevan tarjeta: su nombre ya dice qué son.

  @id:companies-596-6
  Example: Ver quién es una persona del historial
    Given "Aisha Bello" es Administradora en "Sede Norte" y sale en un cambio
    When pulso su avatar
    Then su tarjeta dice "Aisha Bello", «Administrador · Sede Norte», «Activo» y su email, que puedo copiar
    And Esc la cierra y el foco vuelve al avatar

  @id:companies-596-7
  Example: Quien ya no está
    Given "Pablo Ruiz" salió de la empresa y "Nora Puig" eliminó su cuenta
    When abro Empresa › Historial
    Then las entradas de "Pablo Ruiz" llevan su nombre, y su tarjeta dice «Quitado», sin su email ni «Ver en Equipo»
    And las de "Nora Puig" dicen «Cuenta eliminada», sin tarjeta ni enlace

  @id:companies-596-8
  Example: La tarjeta solo da datos de personas de la empresa
    Given una persona de otra empresa, o que ya salió de "Northwind"
    When un administrador de "Northwind" pide su resumen por la API
    Then recibe 404, sin su nombre ni su email
    And un Miembro de "Northwind" recibe 403 pida a quien pida

  @id:companies-410-11
  Example: De la tarjeta a la ficha en Equipo
    Given estoy en Empresa › Historial y abro la tarjeta de "Ana"
    When pulso "Ver en Equipo"
    Then se abre la ficha de Ana en Empresa › Equipo

@issue(#597)
Rule: El historial se filtra por periodo, área, acción, quién lo hizo, sobre quién o qué y dónde, y los filtros van en la dirección
# Filtros en dos niveles. Periodo: Hoy (desde las 00:00 de aquí), Últimos 7 días, Últimos 30 días (por defecto), Últimos 90 días o Personalizado («Desde» y «Hasta», los dos días incluidos; puede faltar uno; sin «Desde», desde el principio). Los demás admiten varios valores y se combinan: Área (Estructura, Equipo, Ajustes, Soporte), Acción, Quién lo hizo (primero «Soporte de worKampo»), Sobre (la empresa, personas, unidades) y Dónde (las unidades como en el árbol, también las desactivadas; una incluye lo que cuelga de ella). Sin buscador de texto libre ni cuántos hay por opción. Dentro de un filtro se busca si tiene más de 6 opciones, sin contar los acentos.
# Quién lo hizo y Sobre ofrecen a las personas que nombran las entradas de la empresa, de cualquier fecha, sin su correo; no salen las cuentas eliminadas ni quien actuó como soporte.
# Dirección: `f.period` = `1` | `7` | `90` | `<desde>..<hasta>` (días `AAAA-MM-DD`), y `f.area`, `f.action`, `f.actorId`, `f.targetId` y `f.unitId` con los valores separados por comas. `?about=` llega como `f.targetId` y `?unit=` como `f.unitId`; el primer cambio de filtros deja la dirección solo con `f.*`. Un valor que la página no ofrece se mantiene, se ve y se puede quitar.
# Sin resultados con filtros: «Ningún cambio coincide». Al final de la lista se amplía de hoy a 7, 30 y 90 días, cambiando la dirección; con un periodo personalizado no hay botón.

  @id:companies-597-1
  Example: Filtrar «Dónde» incluye lo que cuelga de la unidad
    Given "Pablo Ruiz" fue quitado de la empresa, con accesos en "Finanzas" y en "Almacén Norte", dentro de "Sede Norte"
    When abro Empresa › Historial y filtro «Dónde: Sede Norte»
    Then veo su entrada, y no las de "Sede Sur"

  @id:companies-597-2
  Example: Filtros que llegan en la dirección
    When abro el historial con «?f.area=support», con «?about=» o con «?unit=»
    Then el filtro llega aplicado
    And puedo quitarlo y veo el resto de cambios

@issue(#597)
Rule: La ficha de una unidad tiene la pestaña «Historial» para los propietarios y administradores de toda la empresa
# La tercera, tras «Ficha» y «Accesos». «Los últimos cambios aquí y en lo que tiene dentro.»: como mucho los 5 últimos de los 30 días, con la acción y sobre qué, la fecha y quién; sin ninguno, «No hay cambios en los últimos 30 días.». «Ver todo» abre el historial con `?unit=`.

  @id:companies-597-3
  Example: Una unidad incluye lo que cuelga de ella
    Given la ficha de "Sede Norte" en Estructura
    When abro la pestaña «Historial» y pulso «Ver todo»
    Then veo los cambios de "Sede Norte" y también los de "Almacén Norte"

  @id:companies-597-4
  Example: Los últimos cambios, en la propia ficha
    Given que "Lucía" renombró "Almacén Norte", dentro de "Sede Norte"
    When abro la pestaña «Historial» de la ficha de "Sede Norte"
    Then veo ese cambio, con quién lo hizo y cuándo

  @id:companies-597-5
  Example: Sin acceso a toda la empresa no está la pestaña
    Given soy Administrador solo de "Sede Norte", Miembro o Lector
    When abro la ficha de "Sede Norte"
    Then no tiene la pestaña «Historial»

  @id:companies-685-7
  Example: La primera pestaña es la ficha
    Given gestiono "Finca El Robledal" y puedo ver su historial
    When abro la ficha de esa unidad
    Then su primera pestaña se llama "Ficha"

@issue(#662)
Rule: La ficha de un cambio lleva a los demás cambios de esa persona y de esa unidad
# «Más cambios de …» si es sobre una persona cuya cuenta existe (`?about=`), y «Más cambios en …» con la primera unidad que toca, si no es la empresa entera (`?unit=`).
# Cada uno es un icono de historial junto a su dato, no un botón al pie; su texto sale en el tooltip y es su nombre accesible. El de la persona va en «Sobre». El de la unidad va en «Dónde», o en «Sobre» si el cambio es sobre esa misma unidad; nunca en los dos.

  @id:companies-597-6
  Example: Más cambios de una persona o en una unidad
    Given la ficha del cambio que quitó a "Pablo Ruiz", que toca "Finanzas"
    Then puedo abrir «Más cambios de Pablo Ruiz» o «Más cambios en Finanzas»
    And la página se abre con ese filtro

  @id:companies-662-9
  Example: Más cambios, junto a su dato
    Given el cambio que dio acceso a "Aisha Bello" en "Almacén Norte"
    When abro ese cambio
    Then junto a "Aisha Bello" hay un icono «Más cambios de Aisha Bello», y junto a "Almacén Norte", otro «Más cambios en Almacén Norte»
    And cada uno abre el historial con ese filtro
    And en un cambio de nombre de "Oficina Norte" solo hay uno, en «Sobre»

@issue(#662)
Rule: Un cambio recién guardado se deshace desde su aviso
# El aviso del guardado lleva «Deshacer», dura 8 segundos y no se va mientras se señala o tiene el foco; funciona aunque se haya cerrado la ficha. Los demás avisos de éxito siguen en 4.
# Lo llevan el nombre y el tipo de una unidad, y dar, cambiar o quitar un acceso (#413), que se deshace solo desde el aviso.
# No pregunta antes, porque deshacer también se puede deshacer. Al deshacer sale «Cambio deshecho», sin otro «Deshacer», el campo muestra el valor y el foco vuelve a él si sigue en pantalla y no está ya en otro sitio.
# Si falla: «No se ha podido deshacer. Vuelve a intentarlo.», con «Reintentar». Si el dato cambió después: «No se ha deshecho: ha cambiado después.», sin «Reintentar», y la vista se actualiza.

  @id:companies-662-1
  Example: Desde el aviso
    Given una unidad que se llama "Finca Norte"
    When cambio su nombre a "Finca Nrote" y pulso "Deshacer" en el aviso
    Then se llama otra vez "Finca Norte" y el campo lo muestra
    And el historial dice "Renombró la unidad" y "Deshizo el cambio de nombre"

  @id:companies-662-7
  Example: Tiempo para verlo
    When guardo un cambio
    Then el aviso con "Deshacer" dura 8 segundos, y no se va mientras lo señalo o tiene el foco

@issue(#662)
Rule: Un cambio se deshace también desde el historial, solo si es el último de ese dato
# Deshacer es una sola operación del servidor, la misma desde el aviso y desde el historial: vuelve a poner el valor de antes con los permisos de ahora, las comprobaciones y el límite de cambios de una edición normal. No exige poder ver el historial. Sin límite de tiempo, y también lo que hizo otra persona.
# Solo el último cambio de cada dato: si después hubo otro, aunque el valor haya vuelto a ser el mismo, ya no. Si dos personas lo deshacen a la vez, una lo hace y la otra recibe el rechazo.
# Se deshacen el nombre y el tipo de una unidad. Los accesos, solo desde el aviso. Crear, mover, desactivar y reactivar una unidad y crear la empresa no se deshacen.
# En la ficha, «Deshacer» va al final; sale solo donde se puede, sin explicar por qué no donde no. No pregunta antes y, al pulsarlo, se va y el foco pasa al título.
# Deshacer deja su propia entrada, «Deshizo el cambio de nombre» o «de tipo», con un enlace al cambio que deshizo; también se puede deshacer.

  @id:companies-662-2
  Example: Desde el historial, un cambio de otra persona
    Given Marc cambió ayer el nombre de "Oficina Centro" a "Oficina Norte"
    When abro ese cambio en Empresa › Historial y pulso "Deshacer"
    Then la unidad se llama "Oficina Centro"
    And el historial dice "Deshizo el cambio de nombre", con un enlace al cambio de Marc
    And el cambio de Marc ya no tiene "Deshacer"

  @id:companies-662-3
  Example: Ha cambiado después
    Given después de ese cambio alguien le puso "Oficina Este"
    When abro el cambio de Marc
    Then no hay "Deshacer"

  @id:companies-662-4
  Example: Cambia mientras lo miro
    Given tengo abierto un cambio con "Deshacer"
    And otra persona cambia ese dato
    When pulso "Deshacer"
    Then no se cambia nada y el aviso dice "No se ha deshecho: ha cambiado después."

  @id:companies-662-5
  Example: Deshacer lo deshecho
    Given he deshecho un cambio de nombre
    When abro "Deshizo el cambio de nombre" y pulso "Deshacer"
    Then vuelve el nombre que había puesto el cambio original

  @id:companies-662-6
  Example: Sin permiso
    Given veo el historial, pero no puedo editar esa unidad
    When abro un cambio de su nombre
    Then no hay "Deshacer"

  @id:companies-662-8
  Example: Un cambio que no se deshace
    When abro "Movió la unidad" en el historial
    Then no hay "Deshacer"
```

## Terms

- [company](../../../docs/glossary.md#company)
- [tenant](../../../docs/glossary.md#tenant)
- [slug](../../../docs/glossary.md#slug)
- [user](../../../docs/glossary.md#user)
- [membership](../../../docs/glossary.md#membership)
- [member](../../../docs/glossary.md#member)
- [code (`altKey`)](../../../docs/glossary.md#code-altkey)
- [role](../../../docs/glossary.md#role)
- [staff](../../../docs/glossary.md#staff)
- [unit](../../../docs/glossary.md#unit)
- [assignment](../../../docs/glossary.md#assignment)
- [main contact](../../../docs/glossary.md#main-contact)

## Out of scope

- Inicio de sesión, sesión y acceso del personal («Enter as»): `access`.
- Planes, límites y pagos: `billing`.
- Contenido y publicación de la landing: `public-site`.
- La pantalla puede estar en el backoffice, pero la regla vive aquí si `companies` posee el dato o la decisión (regla de propiedad).
