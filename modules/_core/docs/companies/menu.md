# El menú

## Purpose

El menú lateral es la forma de moverse por una empresa: dice en cuál estás, lleva a sus páginas y deja cambiar a otra. Aquí está qué enseña, en qué orden y cómo se comporta en el ordenador, la tableta y el móvil.

Lo usan todas las personas de una empresa, y cada una ve solo las páginas que puede abrir.

Antes de leer las reglas:

- El menú puede estar **fijo**, siempre abierto, o **suelto**: queda una barra de iconos que se abre al pasar el ratón. En el móvil se abre encima de la página.
- Se divide en la fila de arriba (Inicio y las herramientas), la lista de páginas por secciones, «Recientes» y el botón de tu usuario.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Lo que hay dentro de tu menú de usuario y de «Sobre worKampo» está en [las páginas](pages.md); quién puede abrir cada cosa, en [permisos](permissions.md).

## Rules

### Qué enseña

#### Dentro de una empresa, el menú muestra la empresa sola, mi rol en su tooltip y solo lo que ya existe

Último ticket: #446

```gherkin
@id:companies-92-1
Example: El inicio muestra el menú con la empresa sola e «Inicio» arriba como página actual
  Given soy propietario de "Northwind Logistics" y uso un escritorio
  When abro /c/northwind
  Then veo el menú lateral con "Northwind Logistics" sin mi rol debajo
  And un tooltip sobre el nombre dice "Northwind Logistics · Propietario"
  And arriba veo la opción "Inicio" marcada como actual
  And su inicio me saluda por mi nombre

@id:companies-92-2
Example: El menú no muestra lo que aún no existe
  Given abro el inicio de mi empresa
  Then no veo notificaciones, búsqueda, "Página pública", uso del plan, prueba ni "Ayuda"

@id:companies-92-3
Example: «Tu dirección» muestra solo la dirección de la app
  Given abro el inicio de mi empresa
  Then la tarjeta "Tu dirección" muestra la dirección de la app de la empresa
  And no muestra la de la página pública
```

#### Los nombres del menú se leen siempre completos

Último ticket: #92

```gherkin
@id:companies-92-8
Example: Una cuenta sin nombre se muestra con su email
  Given mi cuenta no tiene nombre
  Then el botón de usuario muestra mi email

@id:companies-92-9
Example: Un nombre de empresa largo se corta y se lee entero en un tooltip
  Given el nombre de la empresa tiene 80 caracteres
  Then el menú lo corta con puntos suspensivos y muestra el nombre completo en un tooltip
```

### La fila de arriba y las secciones

#### Arriba del menú van Inicio y las herramientas, y Empresa solo sale a quien tiene algo dentro

Inicio se marca como cualquier otra opción y responde en toda su línea, hasta los iconos de su derecha.

Las páginas de «Empresa» van en el orden de los primeros pasos: Configuración, Estructura, Equipo, Historial, Facturación, Roles y Página pública. Facturación y Página pública aún no existen. En las demás secciones, Configuración es la última. Con el menú plegado en iconos, el de «Empresa» abre Estructura, aunque no sea la primera; desplegado, «Empresa» solo abre y cierra su lista.

Último ticket: #830

```gherkin
@id:companies-446-1
Example: La fila de arriba
  Given estoy en Inicio
  Then arriba del menú veo «Inicio» marcado a la izquierda y ⓘ a la derecha
  And la lista de debajo no lleva «Inicio»

@id:companies-729-3
Example: Toda la línea de Inicio lleva a Inicio
  Given estoy en Estructura
  When pulso en el hueco entre «Inicio» y los iconos de su derecha
  Then llego a Inicio

@id:companies-446-2
Example: Empresa solo para quien tiene algo dentro
  Given un menú con la sección «Empresa» y sus páginas de prueba, ninguna que yo pueda abrir
  Then no veo «Empresa» en el menú

@id:companies-446-3
Example: El orden de una sección
  Given un menú con la sección «Empresa» y sus páginas de prueba
  And que soy propietario
  When abro «Empresa»
  Then veo sus páginas en el orden de la regla
  And solo las que puedo abrir

@id:companies-830-4
Example: El orden de Empresa
  Given soy propietario
  When abro "Empresa" en el menú
  Then veo Configuración, Estructura, Equipo, Historial y Roles, en ese orden
  And con el menú plegado, su icono me lleva a Estructura
```

#### Inicio, Notificaciones, «Sobre worKampo» y Buscar comparten la fila de arriba del sidebar, y el botón de cuenta de las pantallas de tarjeta dice quién ha entrado

Último ticket: #446

```gherkin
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
```

#### Una sección cerrada se asoma con el ratón

Último ticket: #446

```gherkin
@id:companies-446-5
Example: Asomar una sección
  Given un menú con la sección «Empresa» y sus páginas de prueba
  And que «Empresa» está cerrada
  When dejo el ratón encima un momento
  Then se despliega
  And al sacar el ratón se pliega
  And si hago clic se queda abierta, también en la página siguiente
```

### Cambiar de empresa y cerrar sesión

#### Desde el menú cambio de empresa y cierro sesión

Último ticket: #447

```gherkin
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
```

#### Cambio de empresa con un desplegable sobre su nombre, que da mi rol en cada empresa y no ofrece crear una; fuera del menú lateral, mi rol sale en «Elige una empresa» y en el menú de mi cuenta

Con una sola empresa, su nombre es solo un nombre: no lleva «⌄», no abre nada y Tab no se para en él. Las empresas que cuentan son las de «Elige una empresa». Mientras no se sabe cuántas hay, o si no se pueden cargar, sale el nombre solo.

Último ticket: #769

```gherkin
@id:companies-729-1
Example: Con una sola empresa, su nombre no abre nada
  Given que solo estoy en Northwind Logistics
  When pulso su nombre en el menú
  Then no se abre nada
  And el nombre no lleva «⌄»

@id:companies-729-2
Example: Con dos empresas, su nombre abre el desplegable
  Given que estoy en Northwind Logistics y en Clínica Norte
  When pulso el nombre de la empresa en el menú
  Then el desplegable se abre con las dos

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
  And no he abierto ninguna en ese navegador
  When entro
  Then veo «Elige una empresa» con mi rol en cada una
  And no ofrece crear otra empresa

@id:companies-447-4
Example: Mi rol es el de la empresa entera, y sin él la empresa sale con su nombre solo
  Given que en «Beta» solo tengo un rol en un área por debajo de la empresa
  And que en «Alfa» soy Lector de la empresa y Propietario de un área
  When abro el desplegable de empresas
  Then «Alfa» enseña Lector
  And «Beta» sale con su nombre y sin rol
```

### Fijarlo, el móvil y el teclado

#### El menú se adapta al dispositivo y se maneja con teclado

Último ticket: #446

```gherkin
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
  Then el orden es empresa (si estoy en más de una), «Soltar menú lateral», «Inicio», «Sobre worKampo», la lista y usuario
```

#### El menú se suelta con la chincheta tachada y se fija con la chincheta

Último ticket: #446

```gherkin
@id:companies-446-4
Example: Soltar y fijar
  Given que el menú está fijo
  When pulso la chincheta tachada
  Then el menú se pliega
  And al pasar el ratón se abre flotando con la chincheta para fijarlo
```

#### En el móvil y la tableta el menú lleva la misma fila de arriba y se cierra deslizando

Último ticket: #446

```gherkin
@id:companies-446-6
Example: Inicio en el móvil
  Given que estoy en el móvil en Inicio
  When abro el menú
  Then veo Inicio y «Sobre worKampo» arriba
  And al deslizar el menú hacia la izquierda se cierra
```

### Recientes

#### «Recientes», en el pie del menú, enseña las últimas páginas que he abierto y solo las que puedo abrir

Último ticket: #448

```gherkin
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
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [user](../../../../docs/glossary.md#user)
- [role](../../../../docs/glossary.md#role)
- [main role](../../../../docs/glossary.md#main-role)

## Out of scope

- El idioma, el tema y «Sobre worKampo»: [pages.md](pages.md).
- La pantalla para elegir empresa al entrar: [company.md](company.md).
- A quién le salen Equipo, Roles, Historial y Configuración: [members.md](members.md), [roles.md](roles.md), [history.md](history.md) y [settings.md](settings.md).
