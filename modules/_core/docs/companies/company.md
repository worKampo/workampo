# La empresa

## Purpose

Una empresa es el espacio de trabajo de un negocio en worKampo: sus personas, su estructura y sus datos, separados de los de las demás. Aquí está cómo se crea, qué dirección y qué código tiene, y cómo se entra en ella.

Lo usa cualquiera con cuenta: quien crea su primera empresa, y quien está en varias y elige en cuál entra.

Antes de leer las reglas:

- El **slug** es el nombre corto que va en la dirección de la empresa y lo elige quien la crea. El **código** lo pone worKampo y no cambia nunca.
- Quien crea la empresa es su Propietario.
- Para quien no es de una empresa, es como si no existiera.
- Los datos de cada empresa se guardan aparte, en su **shard**. Algunas reglas dicen cómo se mantienen iguales las copias de un mismo dato.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Qué puede hacer cada persona una vez dentro está en [permisos](permissions.md), y cómo se cambia de una empresa a otra, en [el menú](menu.md).

## Rules

### Crear una empresa

#### Quien tiene sesión crea una empresa y entra en ella como propietario y contacto principal

Último ticket: #90

```gherkin
@id:companies-90-1
Example: Crear la primera empresa lleva a su página de inicio
  Given tengo sesión y no pertenezco a ninguna empresa
  When pulso "Crear empresa", escribo el nombre "Northwind Logistics" y pulso "Crear empresa"
  Then se crea la empresa con la dirección /c/northwind-logistics
  And soy su propietario y su contacto principal
  And llego a /c/northwind-logistics y su inicio me saluda por mi nombre
```

#### La URL de la empresa se propone desde el nombre y tiene que ser válida, no reservada y libre

Último ticket: #90

```gherkin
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
```

#### El formulario de crear empresa explica qué es una empresa, guía la URL y anuncia lo que pasa

Último ticket: #166

```gherkin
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
```

#### El campo de la URL lleva solo el slug y debajo muestra la dirección completa de la app de la empresa

Último ticket: #328

```gherkin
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
```

#### El formulario pide solo el nombre, la URL, el idioma por defecto y, si falta, el nombre de la persona

Último ticket: #90

```gherkin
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
```

#### Una empresa se crea una sola vez, aunque se envíe a la vez o se repita la petición

Último ticket: #90

```gherkin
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
```

#### Una empresa a medias se completa cuando quien la creó la abre, aunque ya no tenga la misma petición

Último ticket: #161

```gherkin
@id:companies-161-1
Example: Abrir una empresa a medias la completa para quien la creó
  Given creé la empresa "sol" en inglés pero su parte en el shard no llegó a escribirse
  And ya no tengo la misma petición, porque recargué la página
  When abro /c/sol
  Then entro en ella como propietario, con el inglés como idioma de la empresa
```

#### Una persona tiene un límite de empresas en propiedad; al llegar, Crear empresa enseña el aviso en lugar del formulario

- Cuentan las empresas de las que es propietaria, menos las que se están eliminando. Estar en la de otra persona no cuenta. La cifra y sus excepciones: [limits.md](limits.md).
- Al llegar no se crea ninguna: 409 `companies.owned_limit`.

Último ticket: #827

```gherkin
@id:companies-827-5
Example: Con el límite de empresas lleno no puedo crear otra, y sigo entrando en todas
  Given mi límite es de 2 empresas en propiedad y ya tengo 2
  When abro Crear empresa
  Then leo "Has llegado al límite: ya tienes 2 empresas en propiedad." en lugar del formulario
  And "Volver a mis empresas" sigue ahí, y entro en todas las mías
```

### Entrar y elegir empresa

#### Solo sus miembros entran en una empresa, y para el resto es como si no existiera

Último ticket: #93

```gherkin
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
```

#### Al entrar llego a mi única empresa, a la última que abrí en ese navegador si tengo varias, o a crear una si no tengo ninguna

- Con varias, la primera vez, o si la última ya no se puede abrir, sale el selector, «Elige una empresa». `/companies` lo abre siempre.
- Cuenta como abierta toda empresa en la que entro: por el desplegable, por un enlace o al aceptar una invitación. Con varias pestañas, la última que se abrió.
- Quien entra desde un enlace a una página concreta va a esa página.
- Se guarda por cuenta y sigue ahí al cerrar sesión. Solo se guarda el código de la empresa, que no da ningún permiso; si el navegador no deja guardar, sale el selector.

Último ticket: #730

```gherkin
@id:companies-91-1
Example: Con una sola empresa llego a ella
  Given pertenezco solo a "northwind"
  When entro
  Then llego a /c/northwind

@id:companies-91-2
Example: Con varias empresas veo el selector la primera vez, por orden alfabético y con mi rol en cada una
  Given pertenezco a "northwind", "sol-bakery" y "clinica-norte"
  When entro por primera vez en este navegador
  Then veo el selector con las tres empresas por orden alfabético, cada una con su nombre, mi rol en ella y su dirección

@id:companies-91-3
Example: Sin ninguna empresa llego a crear una
  Given no pertenezco a ninguna empresa
  When entro
  Then llego al formulario de crear empresa

@id:companies-730-1
Example: Vuelvo a la última
  Given pertenezco a "Northwind Logistics" y "Sol Bakery"
  And lo último que abrí en este navegador fue "Sol Bakery"
  When cierro sesión y vuelvo a entrar
  Then llego al Inicio de "Sol Bakery"

@id:companies-730-2
Example: La primera vez elijo
  Given pertenezco a dos empresas y nunca he entrado en este navegador
  When entro
  Then veo «Elige una empresa»

@id:companies-730-3
Example: Ya no estoy en esa empresa
  Given lo último que abrí fue "Sol Bakery", y me han quitado de ella
  And pertenezco a otras dos
  When entro
  Then veo «Elige una empresa», sin "Sol Bakery"

@id:companies-730-4
Example: Un enlace manda más
  Given lo último que abrí fue "Sol Bakery"
  When entro desde un enlace a Equipo de "Northwind Logistics"
  Then llego a Equipo de "Northwind Logistics"

@id:companies-730-5
Example: Otra cuenta en el mismo navegador
  Given la cuenta de antes abrió "Sol Bakery" en este navegador
  When entro con otra cuenta que está en "Sol Bakery" y en otra más
  Then veo «Elige una empresa»
```

#### El selector es solo para elegir una de mis empresas, y solo cuentan mis membresías activas

Crear otra está en [Mi cuenta](../access/account.md). Solo a quien no está en ninguna, que lo vería vacío, le ofrece crear la suya.

Último ticket: #769

```gherkin
@id:companies-91-4
Example: Elegir una empresa lleva a ella
  Given estoy en el selector
  When elijo "Sol Bakery"
  Then llego a /c/sol-bakery

@id:companies-91-5
Example: El selector no ofrece crear otra empresa
  Given estoy en dos empresas
  When abro el selector
  Then solo veo mis empresas, sin "Crear otra empresa"
  When abro crear empresa por su dirección
  Then "Volver a mis empresas" me devuelve al selector

@id:companies-769-1
Example: El selector de quien no está en ninguna empresa
  Given no estoy en ninguna empresa
  When abro el selector
  Then veo "No estás en ninguna empresa" y "Crear empresa"

@id:companies-91-6
Example: Una membresía suspendida no aparece ni abre la empresa
  Given mi membresía en "sol-bakery" está suspendida
  When entro
  Then "sol-bakery" no aparece en el selector
  And /c/sol-bakery me responde 404
```

#### Mis empresas sigue el contrato de los listados de la API: búsqueda, orden, filtros y la respuesta con total y recuentos

Último ticket: #394

```gherkin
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
```

#### Mi rol en Mis empresas es el de mi acceso en la empresa entera, y se pone al día al dar, cambiar o quitar ese acceso

Último ticket: #593

```gherkin
@id:companies-74-17
Example: Un acceso en la raíz da el rol en Mis empresas, y quitarlo lo deja sin rol
  Given "Luis" es Lector en "Finanzas", sin acceso en la raíz, y en Mis empresas "Northwind Logistics" sale sin rol
  When le dan Administrador en la raíz
  Then su rol en Mis empresas pasa a Administrador
  And si después le quitan ese acceso, la empresa vuelve a salir sin rol
  And dar, cambiar o quitar un acceso por debajo de la raíz no cambia su rol en Mis empresas
```

#### El inicio lleva a donde lleva entrar, y sin sesión a /login

Último ticket: #435

```gherkin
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
```

### Su código y sus datos

#### La empresa tiene su código, con el formato del de las cuentas, único entre empresas y distinto del slug, que nunca cambia

Último ticket: #455

```gherkin
@id:companies-455-1
Example: La empresa tiene su código, distinto del slug
  When creo la empresa "Northwind" con el slug "northwind"
  Then la empresa tiene un código con el mismo formato, único entre empresas
  And cambiar su slug más adelante no cambia su código
```

#### Las personas de una empresa viven en su shard: DB_GLOBAL guarda un índice de mis empresas y para entrar manda el miembro del shard

Último ticket: #455

```gherkin
@id:companies-455-2
Example: Crear empresa escribe el índice en global y el miembro en su shard
  When creo la empresa "Northwind"
  Then DB_GLOBAL tiene la empresa y mi fila del índice (core_user_membership) con estado activo y rol principal "owner"
  And su shard tiene mi miembro (core_member) con la copia de mi nombre, email, avatar y código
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
```

#### Las copias de mis datos y de los de la empresa en su shard se ponen al día por una cola, nunca vuelven atrás, y el cron diario arregla lo que falte

Último ticket: #455

```gherkin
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
  When cambian el nombre o el logo de "Northwind" en core_company
  Then la unidad raíz de su shard los muestra, con las mismas reglas de E12 a E14
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [tenant](../../../../docs/glossary.md#tenant)
- [slug](../../../../docs/glossary.md#slug)
- [user](../../../../docs/glossary.md#user)
- [membership](../../../../docs/glossary.md#membership)
- [member](../../../../docs/glossary.md#member)
- [code (`altKey`)](../../../../docs/glossary.md#code-altkey)
- [role](../../../../docs/glossary.md#role)
- [main role](../../../../docs/glossary.md#main-role)
- [unit](../../../../docs/glossary.md#unit)
- [main contact](../../../../docs/glossary.md#main-contact)

## Out of scope

- Iniciar sesión: [`access`](../access/README.md).
- Entrar en una empresa por una invitación: [invitation-link.md](invitation-link.md).
- Cambiar de empresa desde dentro: [menu.md](menu.md).
- Cambiar su nombre o su idioma por defecto: [settings.md](settings.md).
