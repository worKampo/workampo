# Historial

## Purpose

El historial es la lista de los cambios de una empresa: quién hizo qué, sobre quién o qué, dónde y cuándo. Sirve para saber qué ha pasado y a quién afectó.

Lo leen los propietarios y los administradores de toda la empresa, en Empresa › Historial. Nadie puede cambiarlo.

Antes de leer las reglas:

- Cada cambio guardado deja una **entrada**, que se abre en su ficha.
- De una unidad, una entrada enseña el nombre y el sitio que tenía entonces, aunque la estructura haya cambiado después. De una persona enseña el nombre que tiene ahora, o «Cuenta eliminada» si ya no tiene cuenta.
- Si algo lo hizo el soporte de worKampo, se dice que fue el soporte, no qué persona.
- Si no se elige otra cosa, se ven los últimos 30 días.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Volver atrás un cambio está en [deshacer](undo.md).

## Rules

### Qué se guarda

```gherkin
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
```

### Quién lo lee, y qué recibe

```gherkin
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
```

### La página y sus filtros

```gherkin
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
```

### La ficha de un cambio

```gherkin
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
```

### El historial de una unidad o de una persona

```gherkin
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
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [user](../../../../docs/glossary.md#user)
- [member](../../../../docs/glossary.md#member)
- [role](../../../../docs/glossary.md#role)
- [unit](../../../../docs/glossary.md#unit)
- [staff](../../../../docs/glossary.md#staff)

## Out of scope

- Deshacer un cambio: [undo.md](undo.md).
- Lo que guardan los accesos y las invitaciones: [permissions.md](permissions.md), [members.md](members.md) e [invitations.md](invitations.md).
- Las vistas de la tabla: [views.md](views.md).
- El registro de los accesos del soporte: [`access`](../access.md).
