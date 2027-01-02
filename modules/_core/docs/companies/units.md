# Estructura

## Purpose

La estructura es el dibujo de cómo se organiza una empresa: sus sedes, áreas, equipos, edificios y almacenes, unos dentro de otros. Sirve para ordenar la empresa y para decir hasta dónde llega el acceso de cada persona.

La consultan todas las personas de la empresa en Empresa › Estructura. La cambian los propietarios y los administradores.

Antes de leer las reglas:

- Cada pieza es una **unidad**, y juntas forman un árbol. La primera fila, la **raíz**, es la propia empresa.
- Una **rama** es una unidad con todo lo que tiene dentro. Quien administra una unidad solo cambia lo que hay dentro de ella.
- Una unidad no se borra: se **desactiva**, y se puede reactivar.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Quién tiene acceso a cada unidad está en [permisos](permissions.md), y los cambios que ha tenido, en [Historial](history.md).

## Rules

### El árbol

#### La estructura de la empresa es un árbol de unidades cuya primera fila es la empresa, y se ve en Empresa › Estructura

Último ticket: #613

```gherkin
@id:companies-73-1
Example: El árbol empieza por la empresa y enseña cada unidad con su tipo y sus personas
  Given soy Propietario de "Northwind Logistics"
  When abro Empresa › Estructura
  Then la primera fila es la empresa, con su nombre, su logo y la etiqueta "Empresa", sin menú
  And debajo veo el árbol de las unidades activas, cada una con su avatar cuadrado de iniciales, su tipo, cuántas personas tienen acceso y, si no hay administrador en ella ni más arriba (sin contar los de toda la empresa), la insignia "Sin administrador", sin nombres de administradores
  And las cifras "Unidades activas", "Unidades sin administrador", "Unidades desactivadas" y "Todas las unidades" filtran la lista, y la de inicio es "Unidades activas"
```

#### La empresa es siempre la raíz visible del árbol, también sin unidades; su fila es una referencia con el fondo de la página, y la empresa nunca es un lugar, solo «toda la empresa»

Último ticket: #613

```gherkin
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
```

#### Estructura se dibuja como un árbol sin cabeceras ni columnas, igual en escritorio, tableta y móvil, y los botones ✓ y ✕ del campo que se guarda solo dicen qué hacen

Último ticket: #613

```gherkin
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
```

### Buscar

#### La lista de unidades se busca y se filtra por si tienen administrador, enseñando dónde está cada resultado

Último ticket: #73

```gherkin
@id:companies-73-21
Example: Buscar enseña las unidades con las que las contienen, y el filtro «Sin administrador» no cuenta los de toda la empresa
  Given estoy en Empresa › Estructura
  When busco "alm"
  Then veo "Almacén Norte" y "Almacén Sur" con las unidades que las contienen
  And con el filtro "Sin administrador" veo solo las unidades activas sin administrador en ellas ni más arriba, sin contar los de toda la empresa
```

### Crear y editar una unidad

#### Una unidad nueva se crea dentro de otra, con un nombre que no se repite en el mismo sitio

Último ticket: #573

```gherkin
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
```

#### Una empresa tiene un límite de lugares; al llegar, «Nueva unidad» enseña el aviso en lugar del formulario

- Cuentan todas las unidades, también las desactivadas; la empresa no. La cifra y sus excepciones: [limits.md](limits.md).
- Al llegar no se crea ninguna: 409 `companies.places_limit`. Las que hay se pueden cambiar, mover y desactivar.

Último ticket: #827

```gherkin
@id:companies-827-5
Example: Una empresa con una cifra propia puede seguir cuando otra ya no
  Given el límite general es de 3 lugares, "Northwind Logistics" tiene una excepción de 5 y ya tiene 3
  When creo el cuarto
  Then se crea
  And en otra empresa con 3 lugares, "Nueva unidad" dice "Has llegado al límite: tu empresa tiene 3 lugares." y no deja crear
```

#### En la ficha de una unidad que ya existe, el nombre y el tipo se guardan campo a campo

Último ticket: #73

```gherkin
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
```

#### Si dos personas cambian a la vez el mismo dato, la segunda lo sabe antes de pisarlo y elige; si cambian datos distintos, se guardan los dos sin avisar

- Vale para el nombre y el tipo de una unidad, y para los datos de la empresa ([settings.md](settings.md)).
- Mientras dura el aviso, salir del campo no guarda nada. Si al guardar lo mío alguien lo ha vuelto a cambiar, avisa otra vez.
- Si las dos ponen lo mismo, no hay aviso ni segunda entrada en el historial.
- Lo demás responde como siempre: un nombre cogido, un permiso que ya no se tiene o una unidad movida dicen lo suyo, no este aviso.
- Cada unidad lleva un número, `version`, que nace en 1 y sube con cada cambio, también al moverla, desactivarla, reactivarla o deshacer. En las unidades de dentro de una que se mueve no sube: solo cambia su ruta.

Último ticket: #548

```gherkin
@id:companies-548-1
Example: Dos datos distintos se guardan los dos
  Given Ana y Luis abren la ficha de "Almacén Norte"
  And Luis cambia su tipo
  When Ana cambia su nombre
  Then se guardan los dos cambios y nadie ve un aviso

@id:companies-548-2
Example: El mismo dato avisa y no se pisa
  Given Ana está cambiando el nombre de una unidad a "Finca Norte"
  And Luis lo ha cambiado a "Norte 2"
  When Ana pulsa Enter
  Then el campo conserva "Finca Norte", con el borde en ámbar y «Alguien ha puesto «Norte 2» mientras editabas. Guarda para dejar lo tuyo o descarta para quedarte con lo suyo.»
  And ✓ («Guardar lo mío») y ✕ («Dejar lo suyo») quedan a la vista
  And no se ha guardado nada de Ana

@id:companies-548-3
Example: Enter otra vez guarda lo mío
  Given el aviso de "Norte 2"
  When Ana pulsa Enter o ✓
  Then el nombre es "Finca Norte" y el historial tiene las dos entradas

@id:companies-548-4
Example: Esc deja lo suyo, y salir del campo no guarda nada
  Given el aviso de "Norte 2"
  When Ana pulsa en otro sitio de la pantalla
  Then no se guarda nada y el aviso sigue ahí
  And al pulsar Esc o ✕ el campo pone "Norte 2"

@id:companies-548-5
Example: Los cambios seguidos de una misma persona no chocan
  When Ana cambia el nombre y, sin esperar, el tipo
  Then se guardan los dos sin aviso
  And tampoco hay aviso si deshace su cambio y pone otro

@id:companies-548-6
Example: La API rechaza un cambio hecho sobre una versión antigua
  Given dos cambios de la misma unidad, con valores distintos, llegan a la vez con la misma `version`
  Then uno se guarda y el otro recibe 409 `companies.stale_version`, sin escribir la unidad ni el historial
  And si los dos ponen el mismo valor, los dos van bien y solo se escribe una vez
  And un cambio sin `version` se guarda como siempre, y uno con solo `version` o con un campo que no existe recibe 400
```

### Los tipos

#### El tipo se edita en la ficha con los mismos controles que el nombre y además se puede elegir de una lista que el nombre no tiene: los tipos del core que pueden ir ahí y, detrás, los propios que ya usa la empresa

Último ticket: #617

```gherkin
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
```

#### Todas las empresas tienen cinco tipos de unidad del core, Sede, Área, Equipo, Edificio y Almacén, cada uno con su icono y traducido; un tipo propio también vale, sin icono y como se escribió

- En inglés: Site, Area, Team, Building y Warehouse. En catalán: Seu, Àrea, Equip, Edifici y Magatzem.
- Un tipo del core se reconoce escrito en cualquiera de los tres idiomas, sin contar mayúsculas, tildes ni espacios alrededor. También si se guardó por su nombre antes de existir esta regla.
- Se ve en el idioma de quien mira en todo sitio donde sale: la fila, la ficha, el filtro, la búsqueda, la lista del campo y el historial.

Último ticket: #617

```gherkin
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
```

#### Cada tipo del core solo puede ir en ciertos sitios, y se comprueba al crear la unidad y al cambiar su tipo

- La Sede solo cuelga de la empresa. El Edificio, de la empresa, de una Sede o de un Área. Área, Equipo y Almacén, de cualquier unidad.
- Dentro de una unidad de tipo propio va cualquiera menos la Sede. Un tipo propio va en cualquier sitio.
- La lista del campo solo ofrece los tipos del core que pueden ir ahí.
- Mover una unidad no mira el tipo. Una unidad que ya está donde su tipo no puede ir se queda como está, y se puede renombrar, hasta que se cambie su tipo.

Último ticket: #617

```gherkin
@id:companies-617-4
Example: Una sede no va dentro de otra unidad
  When escribo el tipo "Sede" en una unidad que cuelga de "Almacén Norte"
  Then veo «"Sede" no puede ir dentro de Almacén Norte.» y el tipo no se guarda
```

### Mover y desactivar

#### Mover una unidad se lleva lo que tiene dentro, dice quién gana y quién pierde el acceso y nunca deja un ciclo

Último ticket: #73

```gherkin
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
```

#### Desactivar una unidad desactiva lo que tiene dentro, dice quién pierde el acceso y no borra nada; reactivarla solo la enciende a ella y solo si lo de arriba está activo

Último ticket: #73

```gherkin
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
```

#### Mover o desactivar se confirma solo si lo que cambia sigue siendo lo que el diálogo enseñó; si no, nada cambia y el diálogo enseña lo nuevo para volver a confirmar

Último ticket: #586

```gherkin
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
```

### Quién la cambia y hasta dónde

#### Cambia la estructura quien es Propietario o Administrador, solo en lo que hay dentro de donde lo es; el resto la consulta sin ver los accesos

Último ticket: #613

```gherkin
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
```

#### La empresa es la raíz del árbol: nadie la renombra, la mueve ni la desactiva desde aquí

Último ticket: #73

```gherkin
@id:companies-73-16
Example: La raíz no se renombra, no se mueve y no se desactiva
  Given la empresa es la raíz del árbol
  When intento renombrarla, moverla o desactivarla, desde la pantalla o por la API
  Then no hay forma de hacerlo y la API lo rechaza
```

#### Las unidades de otra empresa no existen para mí, la pida con la dirección que la pida

Último ticket: #73

```gherkin
@id:companies-73-19
Example: Una unidad de otra empresa responde 404
  Given soy miembro de "Northwind Logistics" y no de "Contoso"
  When pido por la API, con la dirección de "Northwind Logistics" o la de "Contoso", ver o cambiar una unidad de "Contoso"
  Then recibo 404, como si no existiera
```

#### Una empresa tiene un límite de cambios seguidos en su estructura: crear, renombrar, cambiar el tipo, mover, desactivar y reactivar unidades cuentan juntos, los haga quien los haga

- Holgado: montar a mano una estructura grande no lo alcanza. El valor es de cada entorno, el mismo para todas las áreas de la empresa; cada área lleva su propia cuenta, así que una no frena a otra. Hoy la estructura es la única.
- Se cuenta justo antes de escribir: dos peticiones iguales a la vez pueden contar las dos, aunque solo una cambie algo.

Último ticket: #75

```gherkin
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
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [unit](../../../../docs/glossary.md#unit)
- [role](../../../../docs/glossary.md#role)
- [member access](../../../../docs/glossary.md#member-access)
- [code (`altKey`)](../../../../docs/glossary.md#code-altkey)

## Out of scope

- La pestaña «Accesos» de una unidad: [permissions.md](permissions.md).
- La pestaña «Historial» de una unidad: [history.md](history.md).
- Deshacer un cambio de nombre o de tipo: [undo.md](undo.md).
- Las vistas de la tabla: [views.md](views.md).
