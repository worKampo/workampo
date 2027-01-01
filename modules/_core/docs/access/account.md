# La cuenta

## Purpose

La cuenta de cada persona y su página, «Mi cuenta»: su nombre, su email, su idioma, su código y las empresas donde está.

La usa cualquiera que haya entrado en worKampo, esté o no en una empresa.

Antes de leer las reglas:

- La cuenta es de la persona, no de una empresa: es la misma en todas las suyas.
- El **código** («Código» en pantalla) la identifica y no sirve para entrar.

Cómo se crea y cómo se entra está en [entrar y salir](sign-in.md); elegir una empresa y crearla, en [la empresa](../companies/company.md), y el menú de usuario, en [las páginas](../companies/pages.md).

## Rules

### Elijo el idioma de la interfaz y la app lo recuerda

Último ticket: #94

```gherkin
@id:access-94-1
Example: Cambiar el idioma en /login no pierde el email escrito
  Given estoy en /login en inglés
  When elijo "Español"
  Then la página pasa a español sin perder el email que había escrito

@id:access-94-2
Example: El idioma elegido antes de entrar se guarda en la cuenta
  Given elegí "Español" en /login
  And mi cuenta no tiene idioma guardado
  When entro
  Then mi cuenta guarda "es" como idioma
  And la app está en español

@id:access-94-3
Example: El idioma elegido en el menú de usuario sigue en otro navegador
  Given tengo sesión
  When elijo "English" en mi menú de usuario
  Then la app pasa a inglés
  And al entrar desde otro navegador sigue en inglés

@id:access-94-4
Example: Sin idioma elegido manda el idioma por defecto de la empresa
  Given mi cuenta no tiene idioma elegido
  And la empresa tiene "es" por defecto
  And mi navegador pide inglés
  When abro la empresa
  Then la app está en español

@id:access-94-5
Example: Con un idioma del navegador que no tenemos /login está en inglés
  Given mi cuenta no tiene idioma elegido y no estoy en una empresa
  And no he elegido idioma en /login
  And mi navegador pide francés
  When abro /login
  Then la página está en inglés

@id:access-94-6
Example: El documento declara el idioma de la app
  Given la app está en español
  Then el documento declara lang="es"
```

### «Mi cuenta» es la página de la persona: su nombre, su email, que no se cambia aquí, y su idioma

- Se abre desde el menú de usuario. Dentro de una empresa vive en `/c/<empresa>/account`, y la abre cualquier miembro, con cualquier rol y aunque solo tenga acceso a una unidad.
- Es de la persona, no de la empresa: lleva el menú de la empresa sin ninguna página marcada, y no sale ni en él ni en «Recientes».
- El idioma es el mismo que el del menú de usuario y los dos dicen siempre lo mismo. Al elegirlo cambia la app sin recargar y no sale ningún aviso; si no se guarda, vuelve el anterior y el aviso deja reintentar. Si se eligen dos seguidos, queda el último.

Último ticket: #325

```gherkin
@id:access-325-1
Example: Abrir Mi cuenta desde el menú de usuario
  Given estoy dentro de una empresa
  When abro mi menú de usuario y elijo "Mi cuenta"
  Then llego a Mi cuenta y el menú se cierra; en el móvil, también el menú lateral

@id:access-325-2
Example: Mi email no se cambia aquí
  Given estoy en Mi cuenta
  Then veo mi email, que no se puede cambiar, con "Lo gestiona tu proveedor de acceso"

@id:access-325-3
Example: Cambiar el idioma en Mi cuenta
  Given estoy en Mi cuenta con la app en español
  When elijo "EN"
  Then la app pasa a inglés sin recargar y el menú de usuario también marca "EN"
  And sigue en inglés cuando entro desde otro navegador

@id:access-325-4
Example: Cualquier rol abre Mi cuenta
  Given soy lector solo de "Sede Sur"
  When abro Mi cuenta
  Then veo mi email y mi idioma

@id:access-325-5
Example: Mi cuenta no es una página de la empresa
  Given estoy en Mi cuenta
  Then ninguna página del menú lateral está marcada
  And "Mi cuenta" no sale en "Recientes"

@id:access-325-6
Example: Un idioma que no se guarda
  Given estoy en Mi cuenta con la app en español
  And guardar el idioma falla
  When elijo "EN"
  Then la app sigue en español con "ES" marcado
  And veo un aviso con "Reintentar", que vuelve a pedir el inglés
```

### «Mi cuenta» enseña mis empresas con mi rol en cada una, entra en ellas y crea otra

- Son las mismas de «Elige una empresa», en el mismo orden. Se ven cinco, y «Ver N más» enseña el resto en la misma lista.
- Quien solo tiene acceso en una parte de la empresa no tiene un rol de toda ella: su fila lleva la dirección.
- Si la lista no se puede cargar, solo lo dice ella y deja reintentar: el email y el idioma siguen ahí.

Último ticket: #769

```gherkin
@id:access-769-1
Example: Mis empresas, con mi rol
  Given soy propietario de "Acme" y miembro de "Northwind Logistics"
  When abro Mi cuenta
  Then "Empresas" enseña las dos, con "Propietario" y "Miembro"
  And al pulsar una entro en ella

@id:access-769-2
Example: Más de cinco empresas
  Given estoy en siete empresas
  When abro Mi cuenta
  Then veo cinco y "Ver 2 más", que enseña el resto en la misma lista

@id:access-769-3
Example: Crear otra empresa desde Mi cuenta
  Given estoy en Mi cuenta
  When pulso el "+" de "Empresas"
  Then llego a crear empresa
  And al volver sin crearla estoy en Mi cuenta

@id:access-769-5
Example: Acceso solo en una parte de la empresa
  Given solo tengo acceso en "Sede Norte" de "Acme"
  When abro Mi cuenta
  Then la fila de "Acme" lleva su dirección en lugar de un rol
```

### Cualquiera sale de una empresa desde «Mi cuenta», menos su propietario

- Cada empresa tiene «Salir», que pregunta antes; no hay nada que escribir. Al confirmar se pierde el acceso al instante. La sesión y las otras empresas siguen igual, y para volver hace falta otra invitación.
- Sale cualquiera, sea cual sea su rol y aunque su única unidad esté desactivada. Solo sale uno mismo: a los demás se les quita desde Equipo, y ahí nadie se quita a sí mismo.
- El propietario no sale: su fila lo explica y lleva a «Transferir la propiedad», que se abre en la Configuración de esa empresa, una sola vez.
- Si es la empresa que está abierta, me quedo en Mi cuenta, ya sin su menú. En las otras pestañas que la tenían abierta sale «Ya no estás en …».
- Sin conexión, la pregunta sigue abierta. Si ya había salido y se perdió la respuesta, se da por hecho al volver a confirmar, o solo, al recuperar la conexión o volver a la ventana, también con la pregunta ya cerrada.
- Si mis accesos cambian justo mientras salgo, sigo dentro: 409 `companies.leaving_interrupted`, y la pregunta sigue abierta para volver a intentarlo.
- Nadie se va siendo el contacto principal: pasa al propietario en la misma operación. Las invitaciones que envió no cambian.
- Queda en el historial como «Salió de la empresa», con los accesos perdidos y sin «Deshacer». Si la limpieza se corta, la termina el cron diario, como al [quitar a alguien](../companies/members.md#quitar-a-alguien). No cuenta para el tope de quitar personas.

Último ticket: #768

```gherkin
@id:access-768-1
Example: Salir de una empresa
  Given estoy en "Acme" y en "Northwind Logistics"
  When pulso "Salir" en "Acme" y confirmo con "Salir de la empresa"
  Then su fila desaparece y veo "Has salido de Acme"
  And ya no puedo entrar en "Acme", y en "Northwind Logistics" sigo con la misma sesión

@id:access-768-2
Example: El propietario no sale
  Given soy propietario de "Acme"
  When abro Mi cuenta
  Then su fila dice "Para salir, pasa antes la propiedad a otra persona." y tiene "Transferir la propiedad", que abre ese diálogo en la Configuración de "Acme"
  And si pido salir a la API recibo 403 y no cambia nada

@id:access-768-3
Example: Salir de la empresa que tengo abierta
  Given abrí Mi cuenta desde "Acme"
  When salgo de "Acme"
  Then sigo en Mi cuenta, sin el menú de "Acme"

@id:access-768-4
Example: Salir queda en el historial
  Given "Ana" ha salido de "Acme"
  When el propietario abre el historial
  Then ve "Salió de la empresa", con los accesos que perdió y sin "Deshacer"

@id:access-768-5
Example: Volver a una empresa de la que salí
  Given salí de "Acme" y me invitan otra vez
  When acepto la invitación
  Then solo tengo los accesos de esa invitación

@id:access-768-6
Example: Otra pestaña con la empresa abierta
  Given tengo "Acme" abierta en otra pestaña
  When salgo de "Acme" y sigo en esa pestaña
  Then veo "Ya no estás en Acme"

@id:access-768-7
Example: Salir sin conexión
  Given no tengo conexión
  When confirmo que salgo de "Acme"
  Then la pregunta sigue abierta para volver a intentarlo

@id:access-768-8
Example: Salí, pero la respuesta no llegó
  Given salí de "Acme" y se perdió la respuesta
  When confirmo otra vez, o vuelvo a la ventana
  Then veo "Has salido de Acme", y no "Ya no estás en Acme"

@id:access-768-9
Example: Salir con mi única unidad desactivada
  Given solo tengo acceso en "Sede Norte" de "Acme", que está desactivada
  When salgo de "Acme"
  Then dejo de estar en ella
```

### «Mi cuenta» se abre también sin ninguna empresa abierta, en `/account`

Es el mismo contenido, sin menú lateral y con la barra de arriba de «Elige una empresa». Lleva a ella el menú de usuario de las pantallas sin empresa, y la abre también quien no está en ninguna.

Último ticket: #769

```gherkin
@id:access-769-4
Example: Abrir Mi cuenta desde «Elige una empresa»
  Given estoy en dos empresas y acabo de entrar
  When abro mi menú de usuario y elijo "Mi cuenta"
  Then llego a Mi cuenta sin entrar en ninguna empresa

@id:access-769-6
Example: Mi cuenta sin ninguna empresa
  Given no estoy en ninguna empresa
  When abro /account
  Then veo mi email y mi idioma, "No estás en ninguna empresa" y el "+"
```

### Cada cuenta tiene su código («Código» en pantalla): 3 consonantes, guion y 4 números, al azar, único y que nunca cambia

Último ticket: #455

```gherkin
@id:access-455-1
Example: Una cuenta nueva tiene su código
  Given no tengo cuenta
  When entro por primera vez con el código que me llega por email
  Then mi cuenta tiene un código de 3 consonantes, guion y 4 números, como "BKR-4827"
  And la API de mi cuenta (/api/me) lo devuelve como altKey

@id:access-455-2
Example: El código nunca cambia
  Given mi cuenta tiene el código "BKR-4827"
  When vuelvo a entrar o cambio el idioma
  Then mi código sigue siendo "BKR-4827"

@id:access-455-3
Example: Un código que ya existe se cambia por otro
  Given otra persona tiene el código "BKR-4827"
  And el generador saca primero "BKR-4827"
  When se crea mi cuenta
  Then mi cuenta recibe otro código distinto

@id:access-455-4
Example: Un código escrito a mano se normaliza
  When escribo "bkr4827", "BKR 4827" o "bkr-48i7"
  Then se lee como "BKR-4827", "BKR-4827" y "BKR-4817"
  And "BKA-4827" (con vocal) y "BK-4827" no son códigos
```

### El nombre de la persona solo lo cambia ella; entrar no lo pisa

- Lo cambia en «Mi cuenta», con o sin una empresa abierta, y lo da al aceptar una invitación, si no lo tiene (#412, en `companies`).
- En «Mi cuenta» se guarda solo, al pulsar Enter o ✓ o al salir del campo; Esc y ✕ dejan el que había. Tiene de 1 a 80 caracteres. No hay «Deshacer»: es de la persona y no queda en el historial de ninguna empresa.
- Se guarda sin espacios alrededor. Mi menú de usuario, mi avatar y el saludo del inicio cambian al momento, y después llega a mi ficha en cada empresa donde estoy.

Último ticket: #770

```gherkin
@id:access-455-5
Example: Entrar no pisa el nombre que escribí
  Given mi nombre es "Ana"
  When vuelvo a entrar, con email o con Google
  Then mi nombre sigue siendo "Ana"

@id:access-770-1
Example: Mi nombre en Mi cuenta
  Given me llamo "Ana Ruiz"
  When abro Mi cuenta
  Then "Perfil" enseña mi avatar y "Tu nombre" con "Ana Ruiz", encima de mi email

@id:access-770-2
Example: Una cuenta sin nombre
  Given mi cuenta no tiene nombre
  When abro Mi cuenta
  Then el campo está vacío, con "Nombre y apellidos" de ejemplo, y el avatar lleva la inicial de mi email

@id:access-770-3
Example: Cambiar mi nombre
  Given me llamo "Ana Ruiz"
  When escribo "Ana Ruiz Vidal" y pulso Enter
  Then veo "Nombre guardado" y mi menú de usuario ya dice "Ana Ruiz Vidal", sin recargar
  And los equipos de mis empresas acaban viendo el nombre nuevo

@id:access-770-4
Example: El nombre no se queda vacío
  Given me llamo "Ana Ruiz"
  When borro el nombre y pulso Enter
  Then veo "Escribe tu nombre." y sigo llamándome "Ana Ruiz"

@id:access-770-5
Example: Dejar el nombre que había
  Given he cambiado el texto de mi nombre sin guardarlo
  When pulso Esc
  Then vuelve "Ana Ruiz" y no se guarda nada
```

## Terms

- [user](../../../../docs/glossary.md#user)
- [code (`altKey`)](../../../../docs/glossary.md#code-altkey)
- [company](../../../../docs/glossary.md#company)

## Out of scope

- El nombre y los accesos de alguien dentro de una empresa: [`companies`](../companies/README.md).
