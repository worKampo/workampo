# Equipo

## Purpose

Equipo es la página con las personas de una empresa: quiénes son, qué rol tienen y dónde. Desde ella se abre la ficha de cada una y se la puede quitar de la empresa.

La usan los propietarios y los administradores. A los demás no les sale en el menú.

Antes de leer las reglas:

- Quien administra toda la empresa ve a todas las personas. Quien solo administra una unidad ve a las de su **rama**: esa unidad y lo que tiene dentro.
- La **ficha** es el panel con los datos de una persona. La **tarjeta de resumen** es más corta y se abre desde su avatar.
- Quitar a alguien lo deja fuera al instante. Mientras se limpian sus datos está **saliendo**. Su cuenta y sus otras empresas siguen igual.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Cómo se cambian los accesos está en [permisos](permissions.md), y cómo entra gente nueva, en [invitaciones](invitations.md).

## Rules

### La página

#### Empresa › Equipo enseña a las personas con su acceso a quien puede verlas en alguna unidad; al resto no le sale en el menú y su dirección le da la 403

- `/c/<slug>/team`. La entrada sale a los propietarios y a los administradores, también a quien solo administra una unidad. La paleta de comandos, cuando exista, saca sus entradas de la misma lista que el menú.
- Columnas: Persona y Acceso, en dos líneas: la unidad arriba, con «+N» si tiene más accesos, y el rol debajo. Se enseña el rol más fuerte (Propietario, Administrador, Miembro, Lector) y, a igual rol, el de la unidad más cercana a la empresa; un acceso en la empresa entera dice «Toda la empresa». Un acceso en una unidad desactivada no cuenta.
- Orden: por nombre, sin distinguir mayúsculas ni tildes (quien no tiene nombre va por su email), o por rol. Se busca por nombre y email y se filtra por rol y por unidad (`f.unit`, que incluye lo que tiene dentro).
- Cifras y vistas: «Miembros» («Todos los miembros», la de inicio) y «Propietarios y administradores». Cuentan a todas las personas que puedo ver, sin filtros ni búsqueda. Lo que las invitaciones añaden a la lista, a las cifras y a las vistas está en sus reglas, en `invitations.md`.
- Quien ve la empresa entera ve también a los miembros sin ningún acceso activo. Una persona suspendida sigue en la empresa y sale en la lista y en las cifras; quien está saliendo o ya salió, no.
- Las tildes que no cuentan son las de las lenguas de Europa occidental y las del rumano, y también Ł, Č, Š, Ž y Ø. Otra letra se encuentra escribiéndola igual, con su mayúscula.

Último ticket: #410

```gherkin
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
```

#### Quien solo administra una unidad ve en Equipo a las personas de su rama y solo sus accesos de ahí; el resto no existe para él

Vale para la lista, las cifras, la búsqueda, los filtros, la ficha y la tarjeta de persona, y lo decide el servidor. Lo único que se dice de fuera es que alguien de mi rama tiene también algún acceso ahí, porque entonces no puedo quitarlo de la empresa (#414).

Último ticket: #410

```gherkin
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
```

### La ficha y la tarjeta de resumen

#### La ficha de una persona en Equipo dice sus accesos, y solo eso se cambia en ella

- Cómo se cambian, en las reglas de dar, cambiar y quitar accesos (#413), en `permissions.md`; los del Propietario y los tuyos, en solo lectura.
- Va en la dirección (`?member=`), con el email bajo el nombre y en pestañas (`&pane=`), que se conservan al abrir otra persona: «Ficha» (cuándo se unió, quién la invitó y, al final, el botón para quitarla de la empresa, #414), «Accesos (N)», con los que yo veo («Dónde puede entrar y con qué rol.», los 5 primeros y «Ver N más»), e «Historial». Cada acceso dice la ruta de la unidad, sin la empresa y con su nombre en negrita («Sede Norte › **Almacén Norte**»), lo que abarca debajo y el rol a la derecha (en el móvil, debajo); igual en «Entrará con», la ficha de una invitación. «Invitado por» y las invitaciones, en las reglas de las invitaciones, en `invitations.md`.
- «Ver N más» lleva el foco al primero de los accesos que aparecen.
- Si algo no se puede cargar, «Reintentar» sigue ahí mientras se vuelve a pedir y no pierde el foco; cuando los datos llegan, el foco pasa a ellos. Igual en la ficha de una invitación, en la de un cambio del historial y en el historial de la ficha de una unidad.

Último ticket: #729

```gherkin
@id:companies-729-4
Example: «Ver N más» lleva el foco al primero que aparece
  Given una persona tiene 7 accesos y veo 5
  When pulso «Ver 2 más» con Enter
  Then veo los 7 y el foco está en el sexto

@id:companies-729-6
Example: «Reintentar» no pierde el foco
  Given la ficha de una persona no se ha podido cargar
  When pulso «Reintentar» con Enter
  Then el botón sigue ahí con el foco mientras se vuelve a pedir
  And si la ficha llega, el foco pasa a su pestaña abierta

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
  And dice "La propiedad se pasa a otra persona desde Empresa › Configuración"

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
```

#### El avatar de una persona abre su tarjeta de resumen

- En «Quién» y «Sobre», en la tabla y en la ficha, y en «Consecuencias»: al pasar el ratón, con un clic o con el teclado. Esc la cierra y devuelve el foco.
- Nombre, sus roles y dónde, estado (Activo o Desactivado) y su email con copiar. El email y los roles solo llegan a quien puede ver a esa persona, y solo los de quien sigue en la empresa: quien solo administra una unidad los recibe de las personas de su rama, con los roles que tienen en ella.
- «Ver en Equipo» abre su ficha en Empresa › Equipo; no sale en la de quien ya no está.
- Las unidades y la empresa no llevan tarjeta: su nombre ya dice qué son.

Último ticket: #410

```gherkin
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
```

### Quitar a alguien

#### Quien gestiona todos los accesos de una persona la quita de la empresa: queda fuera al instante, y sus otras empresas y su sesión siguen igual

- `core.members.remove`, con el tope de cambios por empresa. Nadie se quita a sí mismo (403 `companies.access_own`; se sale desde [«Mi cuenta»](../access/account.md)) ni quita al Propietario (403 `companies.access_owner`). Con algún acceso fuera de mi rama, 404, igual que quien no existe. A quien no tiene ningún acceso la quita quien administra toda la empresa.
- Si la limpieza falla, se repite una vez en la misma petición. Si vuelve a fallar, la persona ya está fuera igualmente y quien la quita no ve ningún error: la termina el cron diario, dos personas en cada pasada, elegidas al azar entre las que llevan más de 10 minutos saliendo.
- Queda en el historial como «Quitó de la empresa», con los accesos que pierde. No tiene «Deshacer»: se la vuelve a invitar. Las invitaciones que envió no cambian: son de la empresa.
- Se hace desde el botón «Quitar a Ana…», al final de la pestaña «Ficha», o desde «Quitar de la empresa…» en el menú de su fila, que abre su ficha con la pregunta. La pregunta dice lo que pasa y pide escribir ELIMINAR, en mayúsculas (DELETE en inglés); el botón «Quitar de la empresa» no se puede pulsar antes. Al quitarla se cierra la ficha, la fila se pliega y sale «Has quitado a Ana Ruiz de Northwind Logistics». Sin conexión, la pregunta sigue abierta para volver a intentarlo. Si mientras tanto alguien la quitó o le dio un acceso fuera de mi rama, se cierra y lo dice. Si a quien han quitado es a mí, solo veo «Ya no estás en …».

Último ticket: #414

```gherkin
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
```

#### Quitar a alguien lo deja «saliendo» y sin acceso hasta que termina la limpieza, y la limpieza solo borra lo de antes

- Mientras sale, darle o cambiarle un acceso a quien veo en Equipo responde `companies.member_leaving` antes que cualquier otra regla, también en una unidad de fuera de mi rama (que sería 404); de quien no veo no se dice que está saliendo: 404 (#721). Quitarle uno sigue las reglas de siempre.
- Si mientras la quito le dan, cambian o mueven un acceso, la baja se decide otra vez con lo nuevo: fuera de mi rama, 404 y sigue activa.

Último ticket: #594

```gherkin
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
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [user](../../../../docs/glossary.md#user)
- [member](../../../../docs/glossary.md#member)
- [role](../../../../docs/glossary.md#role)
- [member access](../../../../docs/glossary.md#member-access)
- [unit](../../../../docs/glossary.md#unit)
- [leaving](../../../../docs/glossary.md#leaving)
- [removed](../../../../docs/glossary.md#removed)

## Out of scope

- Dar, cambiar y quitar accesos: [permissions.md](permissions.md).
- Las invitaciones que salen en la lista: [invitations.md](invitations.md).
- La pestaña «Historial» de una persona: [history.md](history.md).
- Las vistas de la tabla: [views.md](views.md).
