# Roles y accesos

## Purpose

Qué puede hacer cada persona en una empresa y dónde. Aquí está lo que permite cada rol, cómo se dan, se cambian y se quitan los accesos, y qué ve quien no tiene permiso.

Los accesos los gestionan los propietarios y los administradores. Los límites los notan todas las personas de la empresa.

Antes de leer las reglas:

- Un **acceso** es un rol en una unidad, y vale también para todo lo que esa unidad tiene dentro. Una persona puede tener varios, y suman.
- Hay cuatro **roles**: Propietario, Administrador, Miembro y Lector. La **matriz** es la lista de lo que permite cada uno.
- **Mi rama** es la unidad donde tengo un acceso, con todo lo que tiene dentro.
- Hay dos negativas distintas: **403**, existe pero no te está permitido, y **404**, para ti no existe.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Las personas y sus fichas están en [Equipo](members.md), y los accesos de quien aún no ha entrado, en [invitaciones](invitations.md).

## Rules

### Qué permite cada rol

Roles y permisos por rama (#74). La matriz aprobada (prototype @ b436469, screens/shared/roles.js), acción por acción:

- Ver quién está y sus accesos: en la unidad y lo que tiene dentro. Administrador sí; Miembro y Lector no.
- Invitar y dar o quitar accesos: en la unidad y lo que tiene dentro. Administrador sí; Miembro y Lector no.
- Quitar a alguien de la empresa: en la unidad y lo que tiene dentro. Administrador sí; Miembro y Lector no.
- Crear, mover y desactivar unidades: solo en lo que tiene dentro. Administrador sí; Miembro y Lector no.
- Cambiar el nombre, el logo y el idioma: la empresa, con un acceso en la raíz. Administrador sí; Miembro y Lector no.
- Ver el historial: la empresa, con un acceso en la raíz. Administrador sí; Miembro y Lector no.
- Pasar la propiedad y borrar la empresa: la empresa. Solo el Propietario.

El Propietario lo tiene todo por regla. Ver la estructura y usar la app no son acciones del core: los tiene todo miembro con un acceso.

#### Cada rol permite en una unidad lo que dice la matriz aprobada, contando sus accesos en esa unidad y más arriba, y nada más

Ejemplo 74-3: aquí valen sus unidades, los accesos que se ven y dar, cambiar y quitar accesos (#593).

Último ticket: #592

```gherkin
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

@id:companies-74-2
Example: Un Lector en la raíz ve todo y no puede ninguna acción del core
  Given soy Lector en la raíz
  Then veo la estructura y la app de toda la empresa
  And no puedo ninguna acción del core en ninguna unidad: la API me responde 403

@id:companies-74-3
Example: Un Administrador de una rama gestiona dentro de ella, y su propia unidad solo para las personas
  Given soy Administrador solo de "Sede Norte"
  Then veo y gestiono las personas y sus accesos de "Sede Norte", "Almacén Norte" y "Oficina Norte"
  And creo, muevo y desactivo unidades dentro de "Sede Norte", pero no "Sede Norte"
  And no cambio el nombre, el logo ni el idioma de la empresa, ni veo su historial
  And en "Sede Sur" y "Finanzas" no puedo nada de eso
```

#### Los permisos son la unión de mis accesos; un acceso en una unidad desactivada o con la pertenencia no activa no da ninguno

Último ticket: #591

```gherkin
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
```

#### Una persona tiene un solo acceso en cada unidad; cambiar su rol cambia ese acceso

Último ticket: #591

```gherkin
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
```

#### Los accesos se leen en cada petición: uno quitado deja de valer en la siguiente, sin cerrar la sesión

Último ticket: #592

```gherkin
@id:companies-74-10
Example: Un acceso quitado deja de valer en la siguiente petición
  Given soy Administrador de "Sede Norte" y tengo la app abierta
  When me quitan ese acceso
  Then mi siguiente petición que lo necesita ya no lo tiene, sin cerrar mi sesión
```

### Dar, cambiar y quitar accesos

#### Quien gestiona personas en una unidad da, cambia y quita ahí los accesos de los demás, y vale desde su siguiente petición

- Quien no gestiona personas en ninguna unidad recibe siempre el mismo 403 `companies.forbidden`, pida lo que pida. «Los demás» son los que veo en Equipo (#721, en su regla). No se da un acceso en una unidad desactivada. Los cambios de accesos de una empresa tienen su propio límite, aparte del de la estructura; repetir lo que ya hay no escribe nada ni cuenta.
- En su ficha, pestaña «Accesos (N)»: el rol de cada acceso es un selector y detrás va la ✕; cada cambio se guarda al momento, con su aviso y «Deshacer», y la ficha sigue abierta. Sin conexión no cambia nada: «Sin conexión: no se ha podido hacer el cambio. Vuelve a intentarlo.». Si le quito el único que veo, deja de salir en mi Equipo y su ficha se cierra.
- El «+» «Dar acceso», a la derecha de «Dónde puede entrar y con qué rol.», abre un bloque con el rol y «Dónde», que empieza en Miembro y en la unidad más alta donde gestiono personas. Con «Guardar» se da y el bloque se cierra; si falla, sigue abierto con lo elegido.
- Si tras el cambio la persona ya no coincide con los filtros, su fila sigue en su sitio hasta que cambies la vista, y el aviso lo dice: «Ana es ahora Administrador en Sede Norte. Ana ya no coincide con los filtros: sigue en la lista hasta que cambies la vista.».

Último ticket: #413

```gherkin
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
```

#### Nadie da, cambia ni quita sus propios accesos ni los del Propietario, ni fuera de su rama, ni un rol cuyos permisos no tiene en esa unidad

Último ticket: #593

```gherkin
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
```

#### El último acceso de una persona no se quita

Se cuenta entre todos los que tiene, también los que no ve quien lo pide; uno en una unidad desactivada no cuenta, porque no deja entrar. Quitárselo todo es quitarla de la empresa (#414). La API responde 409 `companies.last_access`; si dos personas le quitan a la vez los dos que tiene, se queda con uno.

Último ticket: #413

```gherkin
@id:companies-413-4
Example: Su único acceso no se puede quitar
  Given "Ana" tiene un solo acceso
  Then ese acceso no se puede quitar, y su ✕ dice "Es su único acceso. Para quitárselo todo, quítalo de la empresa."
  And una petición que lo quita falla sin cambiar nada
```

#### Solo se da, se cambia y se quita acceso a quien ya veo en Equipo; el resto no existe para mí

- Veo a quien tiene algún acceso, en una unidad activa, donde puedo ver a las personas; si llevo toda la empresa, a todos. Lo decide la misma regla que en el resumen de una persona (#410).
- De quien no veo, la respuesta es el 404 `companies.not_found` de alguien que no es de la empresa, antes que las demás reglas sobre esa persona (que es el Propietario, que está saliendo), y no se escribe nada ni cuenta para el límite. Quien no gestiona personas en ninguna unidad recibe antes su 403.
- «Deshacer» vale aunque el cambio haya sacado a la persona de mi vista, solo en una unidad donde veo a las personas. Invitar por email no cambia.

Último ticket: #721

```gherkin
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
```

#### Dar, cambiar y quitar un acceso queda en el historial y se deshace desde su aviso

- «Dio acceso», «Cambió el rol» y «Quitó acceso», con la persona, el rol y la unidad. Se deshacen con la operación común de deshacer (#662) y con los permisos de quien lo pide: también al deshacer, el último acceso no se quita. En Empresa › Historial no llevan «Deshacer»: devolver un acceso semanas después se hace a propósito, en la ficha.
- Los tres son cambios del mismo dato, el acceso de esa persona en esa unidad: solo se deshace el último. Si después hubo otro, 409 `companies.change_superseded`.

Último ticket: #413

```gherkin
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
```

### Lo que hay fuera de mi rama

#### Las personas y accesos fuera de mis ramas no existen para mí (404); una acción que mi rol no tiene en ninguna unidad es 403

En las vistas previas de mover y desactivar manda primero la gestión de la unidad: sin ella, 403, porque la unidad se ve en la estructura; sus personas se miran después.

Último ticket: #592

```gherkin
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
```

#### Los listados de personas y accesos solo traen los de mis ramas

Último ticket: #592

```gherkin
@id:companies-74-21
Example: Un Administrador de una rama solo recibe las personas y accesos de su rama
  Given soy Administrador solo de "Sede Norte"
  When pido las personas o los accesos de un listado de la empresa
  Then solo vienen los de "Sede Norte" y lo que tiene dentro
  And la suite de aislamiento cubre las ramas: ningún registro de "Sede Sur" o "Finanzas" llega por ninguna ruta
```

### Los accesos de una unidad

#### La pestaña «Accesos» de una unidad dice quién tiene acceso solo en ella y a quién le viene de más arriba

De quien llega de más arriba sin ningún acceso en lo que administra quien mira se ven el nombre y el rol, sin ficha ni tarjeta: su ficha es un 404. Lo decide el servidor.

Último ticket: #729

```gherkin
@id:companies-729-5
Example: «Ver N más» lleva el foco a la primera persona que aparece
  Given 7 personas tienen acceso solo en "Almacén Norte" y veo 5
  When pulso «Ver 2 más» con Enter
  Then veo las 7 y el foco está en la sexta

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
```

### Lo que se ve al no tener permiso

#### Quien entra en algo de su empresa que no puede ver ve «No tienes acceso a esto» dentro de la app, con el menú alrededor; quien no es miembro ve la 404

Último ticket: #103

```gherkin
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
```

#### Una acción que recibe 403 no cambia de pantalla: avisa y la pantalla se refresca sin el botón de esa acción

Último ticket: #103

```gherkin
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
```

#### Quien se queda sin ningún acceso en la empresa ve que ya no tiene acceso, y vuelve a entrar si se lo devuelven

Último ticket: #73

```gherkin
@id:companies-73-20
Example: Con la única unidad de mi acceso desactivada, la empresa me dice que ya no tengo acceso
  Given mi único acceso en "Northwind Logistics" está en "Almacén Norte"
  When un administrador desactiva "Almacén Norte" y yo abro cualquier página de la empresa
  Then veo "Ya no tienes acceso en Northwind Logistics" y "Ir a mis empresas"
  And si la reactivan, vuelvo a entrar
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [member](../../../../docs/glossary.md#member)
- [role](../../../../docs/glossary.md#role)
- [member access](../../../../docs/glossary.md#member-access)
- [member permissions](../../../../docs/glossary.md#member-permissions)
- [unit](../../../../docs/glossary.md#unit)
- [leaving](../../../../docs/glossary.md#leaving)
- [staff](../../../../docs/glossary.md#staff)

## Out of scope

- La página que enseña qué puede hacer cada rol: [roles.md](roles.md).
- Quitar a alguien de la empresa: [members.md](members.md).
- Quién puede invitar, cambiar la estructura o leer el historial: [invitations.md](invitations.md), [units.md](units.md) e [history.md](history.md).
- Mi rol en «Mis empresas»: [company.md](company.md).
- Los permisos del soporte de worKampo: [`access`](../access.md).
