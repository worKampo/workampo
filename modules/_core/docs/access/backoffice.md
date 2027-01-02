# Entrar en el backoffice

## Purpose

El backoffice es la aplicación con la que el equipo de worKampo atiende a las empresas y a sus cuentas. Tiene su propia dirección, aparte de la app.

Lo usa solo el equipo de worKampo, nunca un cliente.

Antes de leer las reglas:

- El **equipo** es la lista de personas que pueden entrar, cada una con un papel: Propietario, Administrador o Soporte.
- La cuenta es la misma que en la app, pero la sesión no: entrar en una no entra en la otra.
- No hace falta estar en ninguna empresa.

Aquí está cómo se entra y lo que se ve al entrar. Cómo se entra en la app está en [entrar y salir](sign-in.md).

## Rules

### Solo entra el equipo de worKampo, con su email y un código

- El código llega por email y funciona igual que [en la app](sign-in.md), con los mismos límites. No se puede entrar con Google.
- A un email que no es del equipo no se le envía código y ve «Sin acceso al backoffice». El texto es el mismo tenga o no cuenta en la app: no dice nada de ella.
- La pantalla de entrar tiene el idioma arriba a la derecha, como la de la app, en español, inglés y catalán.

Último ticket: #335

```gherkin
@id:access-335-1
Example: Alguien del equipo entra
  Given soy "Ana", Administradora del equipo
  When escribo mi email y el código que recibo
  Then llego a Inicio y veo "Hola, Ana", mi papel y el menú

@id:access-335-2
Example: Alguien que no es del equipo
  Given soy "Eva", con cuenta en la app y fuera del equipo
  When pido un código en el backoffice
  Then no me llega ninguno
  And veo "Sin acceso al backoffice" y puedo probar con otro email
```

### La sesión del backoffice y la de la app son distintas

Último ticket: #335

```gherkin
@id:access-335-3
Example: Una sesión no vale en el otro sitio
  Given tengo sesión en la app y soy del equipo
  When abro el backoffice
  Then me pide entrar
  And con sesión solo en el backoffice, la app también me pide entrar
```

### Cada entorno tiene un Propietario, y solo uno, que se crea a mano una vez

- Lo crea un script, con su email. Si ya hay uno, no cambia nada y lo dice.
- Si esa persona ya tiene cuenta, entra con ella. Si no, su primera entrada la crea.

Último ticket: #335

```gherkin
@id:access-335-4
Example: Crear al Propietario
  Given un entorno sin Propietario
  When ejecuto el script con el email de "Ana"
  Then "Ana" entra en el backoffice como Propietaria
  And al ejecutarlo otra vez, con cualquier email, no cambia nada y dice que ya hay uno
```

### Quien deja el equipo se queda fuera en su siguiente paso

El papel se mira cada vez, no solo al entrar.

Último ticket: #335

```gherkin
@id:access-335-5
Example: Dejar el equipo con la sesión abierta
  Given estoy dentro del backoffice
  When me quitan del equipo y hago cualquier cosa
  Then vuelvo a la pantalla de entrar
```

### El Inicio saluda, dice mi papel y lo que hay pendiente, y el menú enseña solo lo que ya existe

- El menú es el de la app: se recoge y se abre igual, y el navegador recuerda cómo lo dejé. Hoy tiene Inicio; «Clientes», con [Empresas](../companies/backoffice.md) y [Usuarios](users.md); y «Plataforma», con [Configuración](../companies/limits-backoffice.md).
- «Recientes» funciona como [el de la app](../companies/menu.md#recientes): se pliega, y el navegador recuerda si está abierto. Ni Inicio ni Mi cuenta cuentan.
- Donde la app pone la empresa, pone «BO» junto al nombre, para no confundirlos. También lo dice la pantalla de carga.
- Los tres papeles ven lo mismo.
- Lo pendiente son las empresas y las cuentas que [piden más](../companies/limits-backoffice.md#a-quien-pide-más-se-le-amplía-o-se-le-responde-por-qué-no). En Inicio hay una línea para las empresas y otra para las cuentas, con cuántas son y la que lleva más tiempo esperando. Cada una lleva a su lista, solo con esas. Sin ninguna, dice «No hay nada pendiente».
- En el menú, Empresas y Usuarios llevan ese número, y «Clientes» la suma cuando está plegado. Cada empresa o cuenta cuenta una vez, aunque pida varias cosas.
- El número se pone al día solo y se quita al responder, no al mirarlo. No es una notificación: lo ven todos hasta que alguien responde.
- El menú de usuario lleva a «Mi cuenta», cambia el idioma y el tema, y cierra la sesión.
- La ayuda y los textos legales son los de la app y se abren en su dirección.

Último ticket: #829

### «Mi cuenta» enseña mi nombre, mi email y mi idioma, los mismos que en la app, y mi papel en el equipo

- Se abre desde el menú de usuario, en `/account`. Los tres papeles la ven igual, y ninguna página del menú queda marcada.
- El nombre y el idioma se cambian con las mismas reglas que [en la app](account.md), y lo que cambio en un sitio se ve en el otro. El nombre llega también a mi ficha en cada empresa donde estoy.
- El email y el papel («Rol» en pantalla) solo se leen; la API rechaza cualquier otro dato. El papel es el del equipo de worKampo, no el rol que tengo en cada empresa, que se ve en la app.
- No tiene mis empresas ni «Eliminar mi cuenta».

Último ticket: #843

```gherkin
@id:access-843-1
Example: Cambiar el nombre
  Given soy "Ana", Administradora del equipo
  When cambio mi nombre en Mi cuenta
  Then se guarda solo y el saludo de Inicio usa el nuevo
  And en la app también me llamo así

@id:access-843-2
Example: El papel no se cambia aquí
  Given soy "Ana", Administradora del equipo
  When abro Mi cuenta
  Then veo mi email y mi papel, y no puedo cambiarlos

@id:access-843-3
Example: Cambiar el idioma
  Given tengo el backoffice en español
  When elijo "Català" en Mi cuenta
  Then el backoffice pasa a catalán, y mi próxima visita también
```

## Terms

- [staff](../../../../docs/glossary.md#staff)
- [user](../../../../docs/glossary.md#user)

## Out of scope

- Entrar en la empresa de un cliente desde el backoffice: no existe todavía.
