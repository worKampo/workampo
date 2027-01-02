# Invitaciones

## Purpose

Invitar es la forma de que alguien nuevo entre en una empresa. Aquí está todo lo que hace quien invita: enviar la invitación, seguirla, cambiarla, renovarla o cancelarla.

Lo usan los propietarios y los administradores, desde Equipo.

Antes de leer las reglas:

- worKampo no envía emails: da un enlace para cada persona, y lo manda quien invita.
- Una invitación ya lleva sus **accesos**: el rol que tendrá esa persona y dónde. No valen hasta que acepta.
- Está **pendiente** hasta que se acepta o se cancela. **Caduca** a los 7 días, y entonces se puede renovar con un enlace nuevo.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Lo que ve quien recibe el enlace está en [el enlace de una invitación](invitation-link.md).

## Rules

### Invitar

#### Quien puede invitar en una unidad invita a varias personas con un rol, todas o ninguna, y obtiene un enlace para cada una

- De 1 a 50 personas por petición, cada petición con una clave propia. El email se guarda sin espacios alrededor y en minúsculas. Cada invitación caduca a los 7 días.
- worKampo no envía emails: con una persona, el recuadro «Envíalo tú» y «Descargar enlaces (CSV)»; con dos o más, solo el CSV.
- Se abre con «Invitar» en la cabecera de Equipo; `?panel=invite` abre el mismo drawer.

Último ticket: #411

```gherkin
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
```

#### El campo «Direcciones de email» convierte en etiqueta lo escrito solo cuando está terminado

Enter, una coma, un punto y coma, un espacio o salir del campo. Una repetida se añade una vez; las que no valen van en rojo y el texto de debajo dice cuántas se omitirán.

Último ticket: #411

```gherkin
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
```

### Quién puede invitar, y cuánto

#### Cada uno invita solo dentro de su rama y con los roles que tiene ahí; nadie invita como Propietario

Propietarios y administradores (`core.members.invite`). Una unidad fuera de la rama, desactivada o de otra empresa no existe: 404. Un rol que no tengo ahí: 403.

Último ticket: #411

```gherkin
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
```

#### Una empresa invita como mucho a un número de personas por periodo

El umbral está en una variable de entorno. Cuenta personas, no peticiones, también las canceladas. Renovar no cuenta. Se mira antes que los emails. Las peticiones rechazadas por sus emails tienen su propia cuenta, con el mismo umbral.

Último ticket: #411

```gherkin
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
```

#### Una empresa tiene un número máximo de personas, y las invitaciones pendientes cuentan

- Cuentan las personas de la empresa, menos las que están saliendo, y las invitaciones pendientes que no han caducado. El máximo y quién puede tener otro: [límites](limits.md).
- Al llegar, «Invitar miembros» muestra el aviso en lugar del formulario. Antes no se nombra el límite, salvo que lo escrito no quepa: entonces dice cuántas personas caben. Si se pasan varios límites, se dice el que deja menos.
- Si no caben todas, no se invita a ninguna: 409 `companies.people_limit`. Vale también si dos personas invitan a la vez: entra solo la petición que cabe entera.
- Renovar una caducada vuelve a ocupar un sitio: sin sitio, se rechaza igual. Si se renuevan varias a la vez, cada una va por su cuenta: se renuevan las que caben, y de las demás se dice que no caben. Aceptar una invitación pendiente siempre se puede.

Último ticket: #827

```gherkin
@id:companies-827-1
Example: Al llegar al límite se ve el aviso y no el formulario
  Given el límite de personas es 3, y la empresa tiene 2 y una invitación pendiente
  When abro "Invitar miembros"
  Then veo "Has llegado al límite: tu empresa tiene 3 personas." y no el formulario

@id:companies-827-2
Example: Cancelar una invitación deja sitio
  Given la empresa está en su límite de personas
  When cancelo una invitación pendiente y abro "Invitar miembros"
  Then veo el formulario

@id:companies-827-3
Example: Si no caben todas, no se invita a ninguna
  Given en la empresa solo cabe 1 persona más
  When escribo 2 direcciones
  Then veo "Solo cabe 1 persona más en tu empresa: sobra 1." y no se envía ninguna
```

### Las pendientes, en Equipo

#### Las invitaciones pendientes y caducadas salen en Equipo junto a las personas, con su estado y cuánto les queda

Insignia: «Caduca en N días» (info), «Caduca pronto» los dos últimos días (warn) y «Caducada» (neg). Filtro y orden «Estado», vistas «Invitaciones pendientes» y «Miembros activos» y la cifra «Invitaciones pendientes», que cuenta las pendientes y las caducadas. Las cifras por rol cuentan también las invitaciones, con el rol que tendrán.

Último ticket: #411

```gherkin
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
```

### Cambiar sus accesos

#### Los accesos de una invitación pendiente se dan, cambian y quitan sin cancelarla, y su enlace sigue siendo el mismo

- Con las reglas de los accesos de una persona (#413): uno por unidad (otro rol ahí lo cambia), el último no se quita y se cuenta entre todos, también los que no ve quien lo pide; uno en una unidad desactivada no cuenta. El límite de cambios es el mismo. Nadie gana ni pierde nada hasta que se acepta.
- Una caducada se renueva antes: 409 `companies.invitation_expired`. Una aceptada o cancelada, 409 `companies.invitation_invalid`. Se comprueba en la misma escritura.
- «Deshacer» es la operación común (#662), solo desde el aviso: si después hubo otro cambio en ese acceso, o la invitación ya no está pendiente, 409 `companies.change_superseded`.
- Quitar el último, también al deshacer, responde 409 `companies.invitation_last_access`: «Necesita al menos un acceso. Para no invitarle, cancela la invitación.»

Último ticket: #692

```gherkin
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
```

### Renovar y cancelar

#### «Renovar enlace» anula el anterior y cancelar quita la invitación

- Renovar y cancelar piden todos los accesos de la invitación dentro de mi rama. Cancelar va en la fila y en la ficha, no en lote. La espera entre dos renovaciones de una invitación es el periodo de todos los límites. Renovar y cancelar tienen cada uno su propia cuenta de cambios de la empresa.
- En lote solo se renuevan las invitaciones; sin ninguna en la selección, «Ninguna de las seleccionadas es una invitación pendiente.» y no se hace nada. Sin conexión, «Sin conexión: no se ha renovado nada.».

Último ticket: #411

```gherkin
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
```

### En el historial

#### Invitar, renovar y cancelar quedan en el historial de la empresa, y no se deshacen

Una entrada por invitación, sobre la persona invitada, nombrada por su email. Con el rol y la unidad al invitar y, al revés, al cancelar; renovar no cambia nada más que el enlace.

Último ticket: #411

```gherkin
@id:companies-411-6
Example: Quién, a quién, con qué acceso y cuándo
  Given invito, renuevo o cancelo una invitación
  Then queda en Empresa › Historial quién lo hizo, a quién, con qué acceso y cuándo
  And una petición rechazada no deja ninguna entrada

@id:companies-411-32
Example: No se deshacen
  Given una entrada de invitar, renovar o cancelar
  Then no se puede deshacer: se arregla cancelando, renovando o invitando otra vez
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [member](../../../../docs/glossary.md#member)
- [role](../../../../docs/glossary.md#role)
- [member access](../../../../docs/glossary.md#member-access)
- [unit](../../../../docs/glossary.md#unit)
- [leaving](../../../../docs/glossary.md#leaving)

## Out of scope

- Abrir el enlace y aceptar: [invitation-link.md](invitation-link.md).
- Los accesos de quien ya está dentro: [permissions.md](permissions.md).
