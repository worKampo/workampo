# La configuración de la empresa

## Purpose

Empresa › Configuración es la página donde se cambian los datos de la empresa: su nombre, su idioma por defecto y su zona horaria. También enseña su dirección web. Desde ella, el Propietario pasa la empresa a otra persona. Aquí está quién la abre, qué se cambia en ella y a quién le llega.

La usan el Propietario y los administradores de toda la empresa. El nombre y el idioma que cambian los ven todas las personas de la empresa.

Antes de leer las reglas:

- El **nombre** y el **idioma por defecto** se eligen al crear la empresa. Su dirección y su código son otra cosa, y no cambian con ellos.
- El **idioma por defecto** es el de quien no ha elegido uno en su cuenta. Quien lo ha elegido sigue con el suyo.
- La **zona horaria** decide qué día es «hoy» en la empresa. Su **país** es siempre España, no se ve y no se puede cambiar.
- Cada dato se guarda solo, sin un botón para toda la página.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

## Rules

### Quién los cambia

#### Solo el Propietario y los administradores de toda la empresa abren Configuración y cambian sus datos

- «Configuración» es la primera página de «Empresa» en el menú. La página se titula «Configuración de Empresa», y así sale también en «Recientes».
- Quien no puede cambiarlos no la ve en el menú, y su dirección le dice «No tienes acceso a esto». Para quien no es de la empresa, no existe.

Último ticket: #830

```gherkin
@id:companies-303-4
Example: La primera página de Empresa
  Given soy propietario o administrador de toda la empresa
  When abro "Empresa" en el menú
  Then "Configuración" es su primera página

@id:companies-303-5
Example: Quien no puede cambiarlos
  Given soy miembro, o administrador solo de "Sede Norte"
  Then "Empresa" no lleva "Configuración" y su dirección dice "No tienes acceso a esto"
  And una petición que cambia el nombre o el idioma se rechaza sin cambiar nada

@id:companies-809-5
Example: Tampoco cambian la zona horaria
  Given soy miembro, o administrador solo de "Sede Norte"
  When una petición mía cambia la zona horaria
  Then se rechaza y no cambia nada
```

### El nombre

#### El nombre se guarda al pulsar Enter o al salir del campo, y llega a todos los sitios donde sale la empresa

- Sigue las mismas reglas que al crear la empresa: de 1 a 80 caracteres. Uno que no vale se queda en el campo, que dice por qué.
- Quien lo cambia lo ve en el momento en el menú. También cambia en el selector de empresas, en «Elige una empresa» y en la raíz de Estructura.
- La dirección y el código de la empresa no cambian.
- No lleva «Deshacer»: se vuelve a cambiar en su campo, y el historial dice cuál era el de antes.
- Su entrada en el historial puede tardar unos segundos; si algo falla al guardarla, llega con el repaso diario. Nunca hay una entrada de un cambio que no se hizo.

Último ticket: #303

```gherkin
@id:companies-303-1
Example: Cambiar el nombre
  Given soy propietario de "Northwind"
  When en Empresa › Configuración cambio el nombre a "Northwind Logistics" y pulso Enter
  Then un aviso dice "Nombre guardado"
  And el menú, el selector de empresas y la raíz de Estructura dicen "Northwind Logistics"
  And la dirección de la empresa no cambia

@id:companies-303-2
Example: Dejarlo como estaba
  Given he cambiado el nombre sin guardarlo
  When pulso Esc
  Then vuelve el nombre guardado y no se guarda nada

@id:companies-303-3
Example: Un nombre vacío
  When dejo el nombre vacío y pulso Enter
  Then no se guarda y el campo dice por qué

@id:companies-303-6
Example: El cambio queda en el historial
  Given he cambiado el nombre de "Northwind" a "Northwind Logistics"
  Then Empresa › Historial tiene la entrada, con quién, cuándo y los dos nombres
```

### La dirección web

#### La dirección web se ve y se copia, y no se cambia

- Va entre el nombre y el idioma por defecto: la dirección completa de la app de la empresa, la misma que enseña [Inicio](pages.md).
- Es texto normal, no un campo. En el móvil, una larga baja de línea y se lee entera.
- A su derecha, el icono «Copiar dirección» la copia entera y lo dice con un aviso, como en Inicio.

Último ticket: #841

```gherkin
@id:companies-841-1
Example: Copiar la dirección
  Given abro Configuración de "Sol Bakery"
  When pulso el icono de copiar de "Dirección web"
  Then se copia la dirección completa de "Sol Bakery" y un aviso dice "Enlace copiado"

@id:companies-841-2
Example: Una dirección larga, en el móvil
  Given la dirección de mi empresa no cabe en una línea
  When abro Configuración en el móvil
  Then la dirección baja de línea y se lee entera, sin ensanchar la página
```

### El idioma por defecto

#### El idioma por defecto se guarda al elegirlo y solo lo nota quien no ha elegido uno en su cuenta

- Quien no ha elegido idioma ve el nuevo la próxima vez que carga la app: nunca cambia mientras trabaja.
- Si quien lo cambia tampoco ha elegido el suyo, su app pasa a ese idioma en el momento.
- Si no se puede guardar, sigue marcado el anterior y el aviso ofrece «Reintentar».
- El cambio y su entrada en el historial se guardan a la vez. No lleva «Deshacer».

Último ticket: #303

```gherkin
@id:companies-303-7
Example: Cambiar el idioma por defecto
  Given soy administrador de toda la empresa, que tiene el español por defecto
  When elijo "EN" en "Idioma por defecto"
  Then se guarda al momento y un aviso dice "Idioma por defecto guardado"
  And un miembro que no ha elegido idioma ve la app en inglés la próxima vez que la carga
  And Empresa › Historial tiene la entrada, con quién, cuándo y los dos idiomas

@id:companies-303-8
Example: Quien eligió el suyo lo conserva
  Given "Ana" eligió catalán en su cuenta
  When la empresa cambia su idioma por defecto a inglés
  Then "Ana" sigue viendo la app en catalán

@id:companies-303-9
Example: Sin conexión
  Given no hay conexión
  When elijo otro idioma
  Then sigue marcado el anterior y el aviso lo dice, con "Reintentar"
```

### El país y la zona horaria

#### La zona horaria se guarda al elegirla y decide qué día es «hoy» en la empresa

- Se elige entre las del país de la empresa: «Península y Baleares» y «Canarias». Cualquier otra se rechaza.
- Una empresa nueva, y las que ya existían, empiezan con España y «Península y Baleares».
- «Hoy» es el mismo día para toda la empresa, esté donde esté el ordenador de cada persona. El periodo del [Historial](history.md) no la sigue: su «Hoy» empieza a las 00:00 del ordenador de quien lo mira.
- Cambiarla no cambia nada de lo ya guardado, ni el idioma o el formato de las fechas, que siguen el idioma de cada persona.
- Si no se puede guardar, vuelve la anterior y el aviso ofrece «Reintentar».
- El cambio y su entrada en el historial se guardan a la vez. No lleva «Deshacer».

Último ticket: #809

```gherkin
@id:companies-809-1
Example: Cambiar la zona horaria
  Given soy propietario de una empresa con "Península y Baleares"
  When elijo "Canarias" en "Zona horaria"
  Then se guarda al momento y un aviso dice "Zona horaria guardada"
  And Empresa › Historial tiene la entrada, con quién, cuándo y las dos zonas

@id:companies-809-2
Example: Qué día es hoy
  Given son las 00:30 del 2 de marzo en la península
  Then "hoy" es 2 de marzo en una empresa de "Península y Baleares"
  And es 1 de marzo en una de "Canarias"

@id:companies-809-3
Example: Una empresa nueva
  When se crea una empresa
  Then su país es España y su zona, "Península y Baleares"

@id:companies-809-4
Example: Una zona de otro país
  Given una empresa de España
  When una petición le pone la zona "America/Santiago"
  Then se rechaza y no cambia nada

@id:companies-809-6
Example: Sin conexión al cambiar la zona
  Given no hay conexión
  When elijo otra zona
  Then vuelve la anterior y el aviso lo dice, con "Reintentar"
```

### Dos personas a la vez

#### Si dos personas cambian a la vez el mismo dato de la empresa, no se pisa sin avisar; si cambian datos distintos, se guardan los dos sin aviso

- El nombre avisa y espera a que se elija, como el [nombre de una unidad](units.md).
- El idioma y la zona horaria pasan a mostrar lo que eligió la otra persona, con este aviso debajo hasta el siguiente cambio: «Alguien lo ha cambiado mientras editabas y ahora ves lo suyo. Tu cambio no se ha guardado: si lo quieres, elígelo otra vez.» Los lectores de pantalla lo anuncian.
- Si las dos eligen lo mismo, no hay aviso ni segunda entrada en el historial. Los cambios seguidos de una misma persona tampoco chocan.
- A quien ve el aviso del idioma no le cambia el idioma de la app: lo que elige otra persona se nota la próxima vez que se carga.
- En la API, el nombre lleva su número, `version`, y el idioma y la zona horaria comparten otro, `configVersion`. Nacen en 1 y suben con cada cambio. Un cambio manda en `version` el de su dato y la respuesta trae el nuevo; si ya no es el último, recibe 409 `companies.stale_version` y no se escribe nada. Si el dato ya tiene ese mismo valor no hay choque: responde bien, con el número actual y sin escribir nada.

Último ticket: #548

```gherkin
@id:companies-548-7
Example: El mismo idioma
  Given Ana y Luis tienen abierta Configuración, con el idioma en English
  And Luis lo cambia a Español
  When Ana elige Català
  Then queda marcado Español, con el aviso debajo
  And no se ha guardado nada de Ana

@id:companies-548-8
Example: El nombre y el idioma
  Given Ana y Luis tienen abierta Configuración
  And Luis cambia el idioma
  When Ana cambia el nombre
  Then se guardan los dos sin aviso
```

### La propiedad

#### Solo el Propietario pasa la propiedad, y solo a un administrador de toda la empresa

- Al final de Configuración, él tiene el botón «Transferir la propiedad…»; desde su fila de [«Mi cuenta»](../access/account.md) se llega aquí con el diálogo ya abierto. Los demás no lo ven, y su petición se rechaza.
- El diálogo lista a los administradores de toda la empresa, con su email. Quien lo es solo de una unidad no sale, ni quien está desactivado o saliendo de la empresa.
- El botón se activa al elegir a alguien, y dice a quién: «Transferir a Luis». No hay que escribir nada. Pulsar fuera no cierra el diálogo.
- Si no hay ninguno, el diálogo lo dice y ofrece «Ir a Equipo».
- Si la empresa ya es de otra persona, al abrir el diálogo o al transferir, se cierra, un aviso lo dice y el botón desaparece.
- Si se pierde la conexión al transferir, un aviso dice que no se sabe si la propiedad ha cambiado y pide recargar la página antes de repetirlo.
- Quien ya tiene todas las empresas en propiedad que puede tener ([limits.md](limits.md)) sale en la lista, pero no se puede elegir, y debajo de su nombre dice por qué.
- Quien puede recibirla se comprueba otra vez al hacerlo. Si ya no puede, no cambia nada: el diálogo lo dice y la lista se actualiza.

Último ticket: #827

```gherkin
@id:companies-360-2
Example: Un administrador de una sola unidad no puede recibirla
  Given "Ana" es administradora solo de "Sede Norte"
  When abro "Transferir la propiedad…"
  Then "Ana" no está en la lista
  And una petición que le pasa la propiedad se rechaza sin cambiar nada

@id:companies-360-3
Example: Sin administradores
  Given la empresa no tiene administradores de toda la empresa
  When abro "Transferir la propiedad…"
  Then dice que solo uno de ellos puede recibir la propiedad y ofrece "Ir a Equipo"

@id:companies-360-4
Example: Un administrador no la pasa
  Given soy administrador, no propietario
  Then no veo "Transferir la propiedad…"
  And una petición que la transfiere se rechaza sin cambiar nada

@id:companies-360-5
Example: Deja de ser administrador mientras decido
  Given tengo el diálogo abierto con "Luis" elegido
  And mientras tanto "Luis" deja de ser administrador de toda la empresa
  When pulso "Transferir a Luis"
  Then no cambia nada, el diálogo dice que ya no puede recibirla y la lista se actualiza

@id:companies-827-6
Example: Quien está en su límite de empresas no puede recibirla
  Given "Luis" es administrador de toda la empresa y ya tiene todas las empresas en propiedad que puede tener
  When abro "Transferir la propiedad…"
  Then "Luis" sale en la lista sin poder elegirlo, y leo "No puede recibirla: ya tiene todas las empresas en propiedad que puede tener."
  And una petición que le pasa la propiedad se rechaza sin cambiar nada
```

#### Al pasarla, los dos cambian de rol a la vez: la empresa nunca queda sin propietario ni con dos

- Quien la recibe pasa a Propietario y quien la pasa, a Administrador de toda la empresa. Los demás accesos de los dos no cambian.
- Vale desde lo siguiente que haga cada uno, sin volver a entrar.
- De dos transferencias a la vez, una vale y la otra se rechaza. Si a la vez están quitando a quien la recibe, o la recibe y sigue dentro, o sale y el Propietario no cambia.
- El cambio y su entrada en el historial se guardan a la vez. La entrada dice quién lo hizo, quién era el propietario y quién lo es ahora. No lleva «Deshacer»: el nuevo propietario puede devolverla.
- El contacto principal de la empresa pasa también al nuevo propietario. Si eso falla, la propiedad ya ha pasado y el contacto se corrige con el repaso diario. Cada día repasa hasta donde le da tiempo: con muchas empresas, puede tardar varios días en llegar a una.

Último ticket: #360

```gherkin
@id:companies-360-1
Example: Pasar la propiedad
  Given soy el propietario y "Luis" es administrador de toda la empresa
  When abro "Transferir la propiedad…", elijo a "Luis" y pulso "Transferir a Luis"
  Then un aviso dice que "Luis" es ahora el propietario y yo, administrador
  And "Transferir la propiedad…" desaparece de mi página de Configuración

@id:companies-360-6
Example: Queda en el historial y cambia el contacto principal
  Given he pasado la propiedad a "Luis"
  Then Empresa › Historial tiene la entrada, con quién, a quién y cuándo
  And "Luis" es también el contacto principal de la empresa

@id:companies-360-7
Example: Dos transferencias a la vez
  Given dos peticiones a la vez pasan la propiedad a personas distintas
  Then solo una vale y la empresa tiene un único propietario

@id:companies-360-8
Example: Lo están quitando a la vez
  Given un administrador está quitando a "Luis" mientras yo le paso la propiedad
  Then o "Luis" es el propietario y sigue dentro, o sale y el propietario sigo siendo yo

@id:companies-360-9
Example: Falló el contacto principal
  Given la propiedad pasó a "Luis" pero falló el cambio del contacto principal
  When el repaso diario llega a la empresa
  Then "Luis" es el único contacto principal de la empresa
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [role](../../../../docs/glossary.md#role)
- [slug](../../../../docs/glossary.md#slug)
- [code (`altKey`)](../../../../docs/glossary.md#code-altkey)

## Out of scope

- Elegir el nombre y el idioma al crear la empresa: [company.md](company.md).
- El idioma de cada persona: [pages.md](pages.md).
- Qué permite cada rol: [permissions.md](permissions.md).
- Leer los cambios: [history.md](history.md).
