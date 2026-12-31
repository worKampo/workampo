# Access

## Purpose

Cómo se entra en worKampo y cómo se sale: las pantallas de entrada, la cuenta de cada persona y cuánto dura su sesión. También es el sitio de las reglas para que el soporte de worKampo entre en una empresa («Enter as»: con qué motivo, cuánto tiempo y qué queda registrado), que aún no hay.

Lo usa todo el mundo: es lo primero que ve cualquiera, tenga ya cuenta o no.

Antes de leer las reglas:

- No hay contraseñas. Se entra con un **código** de un solo uso que llega por email, o con Google.
- La **cuenta** es de la persona, no de una empresa, y se crea sola la primera vez que entra.
- La **sesión** es lo que evita tener que entrar cada vez. Se acaba al salir o a los 30 días.
- Cada cuenta tiene además su **código** fijo («Código» en pantalla), que la identifica y no sirve para entrar.

A qué empresa se llega después de entrar, y qué se puede hacer en ella, está en [las empresas](companies/README.md).

## Rules

### Se entra con un código que llega por email; la primera vez se crea la cuenta

Último ticket: #91

```gherkin
@id:access-96-1
Example: Pedir un código lleva a la pantalla de código y la respuesta no lo contiene
  Given no tengo sesión
  When abro /login, escribo "ana@example.com" y pulso "Continuar"
  Then se pide a WorkOS un código para "ana@example.com"
  And veo la pantalla para escribir el código, que dice a qué email lo enviamos
  And la respuesta de nuestra API no contiene el código

@id:access-96-2
Example: El código correcto de un email sin cuenta crea la cuenta y abre sesión
  Given pedí un código para "ana@example.com" y no existe ninguna cuenta con ese email
  When escribo el código correcto
  Then se crea mi cuenta con el email "ana@example.com"
  And tengo sesión
  And llego al formulario de crear empresa

@id:access-96-3
Example: Un código incorrecto o caducado no abre sesión
  Given estoy en la pantalla de código
  When escribo un código incorrecto o caducado
  Then no tengo sesión
  And veo que el código no es válido y puedo pedir otro
```

### Las peticiones de código y los intentos con código tienen un límite

Último ticket: #96

```gherkin
@id:access-96-4
Example: Tras demasiados intentos no se comprueba el código
  Given superé el número de intentos permitido para un email (cuentan todos, aciertos incluidos)
  When escribo otro código
  Then no se comprueba
  And veo que debo esperar antes de intentarlo de nuevo

@id:access-96-5
Example: Tras demasiadas peticiones no se envía otro código
  Given pedí códigos para el mismo email más veces de las permitidas
  When pido otro
  Then no se envía
  And veo que debo esperar antes de pedir otro
```

### Se entra con Google

Último ticket: #96

```gherkin
@id:access-96-6
Example: Google confirma y vuelvo con sesión
  Given no tengo sesión
  When pulso "Continuar con Google" en /login y Google me confirma
  Then vuelvo a worKampo con sesión

@id:access-96-7
Example: Un state que no generó mi navegador no crea sesión
  Given vuelvo de Google con un "state" que no es el que generó mi navegador
  When llega la respuesta
  Then no se crea ninguna sesión
```

### Tras entrar vuelvo a la página de la app que abrí; una dirección fuera de worKampo se ignora

La portada, `/`, no es una página de la app: volver a ella es como no pedir ninguna.

Último ticket: #730

```gherkin
@id:access-91-1
Example: Entrar con un código me devuelve a la página que abrí
  Given no tengo sesión
  When abro /c/northwind/settings y entro con un código
  Then vuelvo a /c/northwind/settings

@id:access-91-2
Example: Entrar con Google me devuelve a la página que abrí
  Given no tengo sesión
  When abro /c/northwind/settings y entro con Google
  Then vuelvo a /c/northwind/settings

@id:access-91-3
Example: Una dirección de vuelta de otro sitio se ignora
  Given abro /login con returnTo "https://otro-sitio.example.com"
  When entro
  Then no salgo de worKampo
  And llego a donde me lleva tener una empresa, varias o ninguna

@id:access-91-4
Example: Con sesión, /login no vuelve a pedir que entre
  Given tengo sesión
  When abro /login con returnTo "/c/northwind"
  Then llego a /c/northwind sin volver a entrar

@id:access-730-1
Example: Volver a la portada lleva a la app
  Given abro /login con returnTo "/"
  When entro
  Then llego a donde me lleva entrar sin pedir ninguna página, no a la portada
```

### Una identidad abre solo su cuenta enlazada; un email igual nunca enlaza solo

Último ticket: #96

```gherkin
@id:access-96-8
Example: Una identidad enlazada entra en su misma cuenta
  Given tengo una cuenta enlazada a mi identidad de WorkOS
  When entro otra vez con código o con Google
  Then entro en esa misma cuenta
  And no se crea otra cuenta

@id:access-96-9
Example: Una identidad sin email verificado no entra
  Given WorkOS devuelve una identidad cuyo email no está verificado
  When completo la entrada
  Then no tengo sesión
  And veo un mensaje que me pide entrar con un email verificado

@id:access-96-10
Example: Una identidad nueva con el email de otra cuenta no entra ni se enlaza
  Given existe una cuenta con el email "ana@example.com" enlazada a otra identidad
  When entro con una identidad nueva cuyo email verificado es "ana@example.com"
  Then no tengo sesión
  And no se crea otra cuenta ni se enlaza la identidad
  And veo un mensaje que me pide contactar con soporte

@id:access-96-11
Example: Un email verificado nuevo se guarda en la cuenta al entrar
  Given mi identidad de WorkOS tiene ahora el email verificado "ana.nueva@example.com"
  When entro
  Then mi cuenta guarda el email "ana.nueva@example.com"

@id:access-96-12
Example: Un email verificado nuevo que es de otra cuenta no cambia nada
  Given mi identidad de WorkOS tiene ahora un email verificado que pertenece a otra cuenta
  When entro
  Then no tengo sesión
  And ninguna de las dos cuentas cambia
  And veo un mensaje que me pide contactar con soporte
```

### La sesión es nueva en cada entrada, dura 30 días y se revoca al salir

Último ticket: #96

```gherkin
@id:access-96-13
Example: La cookie de sesión es __Host-, HttpOnly, Secure y SameSite=Lax y sustituye a la anterior
  Given entro con éxito
  Then la cookie de sesión empieza por "__Host-" y es HttpOnly, Secure y SameSite=Lax
  And la sesión anterior de ese navegador, si la había, deja de valer

@id:access-96-14
Example: Cerrar sesión la revoca
  Given tengo sesión
  When pulso "Cerrar sesión"
  Then mi sesión queda revocada
  And si abro una página de la app vuelvo a /login

@id:access-96-15
Example: Una sesión de más de 30 días ya no vale
  Given mi sesión se creó hace más de 30 días
  When abro una página de la app
  Then vuelvo a /login
```

### Una pestaña que se quedó con otra cuenta lo nota al volver a ella

- Al volver a una pestaña o a una ventana de la app se comprueba quién ha entrado. Vale también con dos ventanas a la vista: cuenta pulsar en ella.
- Si es otra cuenta, la app olvida los datos de la anterior y va a donde se llega al entrar, con el aviso «Ahora estás con otra cuenta: ana@example.com», con el email de la actual, también si la página se recarga entonces por haber una versión nueva. Lo que estaba a medio escribir se pierde: era de la otra cuenta.
- Lo que se guarda justo al volver espera a esa comprobación, y si es otra cuenta no se guarda. Si en 10 segundos no hay respuesta, falla sin guardarse y se puede volver a intentar.
- Si es la misma cuenta, no pasa nada. Si no hay sesión, tampoco: la siguiente página pide entrar. En las pantallas de entrada no se comprueba.
- Usar dos cuentas a la vez en el mismo navegador no se puede.

Último ticket: #778

```gherkin
@id:access-778-3
Example: Otra cuenta en otra pestaña
  Given la app abierta en dos pestañas con la cuenta de Ana
  When en una salgo y entro con la de Luis, y vuelvo a la otra
  Then ya no se ven los datos de Ana
  And un aviso dice que ahora estoy con la cuenta de Luis

@id:access-778-4
Example: La misma cuenta
  Given un campo a medio escribir
  When cambio de pestaña y vuelvo con la misma cuenta
  Then lo escrito sigue ahí y no sale ningún aviso
```

### Las pantallas de entrada son nuestras, sin contraseña y en el idioma elegido; si no hay, en el de la página de la que se viene, y si tampoco, en el del navegador

- El orden de toda la app: el idioma de la cuenta, el de la empresa, el elegido antes de entrar, el de la página de la que se viene y el del navegador.
- Venir de una página no es elegir: no se guarda en la cuenta ni como elegido. Sigue en esa pestaña mientras se entra, también con Google y al recargar, hasta que la cuenta o la empresa digan el suyo.
- Un idioma que no tenemos, o mal escrito en la dirección, se ignora.
- La página de una invitación no lo tiene en cuenta, ni las de entrada cuando se va a una.

Último ticket: #778

```gherkin
@id:access-96-16
Example: /login y la pantalla de código no cargan nada de otro origen ni piden contraseña
  Given abro /login o la pantalla de código
  Then la página no carga ningún script, fuente ni imagen de otro origen
  And no muestra contraseña, "¿Olvidaste la contraseña?" ni "Crea una cuenta"

@id:access-96-17
Example: Con el navegador en español /login está en español
  Given mi navegador pide español
  When abro /login
  Then la página está en español

@id:access-96-18
Example: El smoke de staging entra con un código creado por la API de WorkOS
  Given el smoke de staging crea un código para su usuario con la API de WorkOS
  When lo escribe en la pantalla de código
  Then entra con sesión, sin usar ninguna contraseña

@id:access-778-1
Example: Entrar en el idioma de la página
  Given un navegador en inglés que nunca ha elegido idioma en la app
  When leo la web en español y pulso "Entrar"
  Then la entrada está en español

@id:access-778-2
Example: Manda el idioma que ya elegí
  Given elegí catalán en la entrada
  When leo la web en español y pulso "Entrar"
  Then la entrada está en catalán
```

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

### «Mi cuenta» es la página de la persona: su email, que no se cambia aquí, y su idioma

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

@id:access-769-5
Example: Acceso solo en una parte de la empresa
  Given solo tengo acceso en "Sede Norte" de "Acme"
  When abro Mi cuenta
  Then la fila de "Acme" lleva su dirección en lugar de un rol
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

### Las pantallas de entrada tienen una barra arriba con el logo a la izquierda y el idioma a la derecha, la tarjeta en el centro y un pie legal

En el pie, los términos y la privacidad enlazan a su texto, en otra pestaña, cuando [está publicado](public-site.md).

Último ticket: #672

```gherkin
@id:access-280-1
Example: Sin sesión, el idioma va arriba a la derecha
  Given no he entrado
  When abro la página de entrada
  Then veo el logo arriba a la izquierda y el selector de idioma arriba a la derecha
  And la tarjeta está en el centro

@id:access-280-2
Example: Antes de entrar, el pie avisa de los términos
  Given no he entrado
  When abro la página de entrada
  Then el pie dice "© 2026 worKampo · Al continuar, aceptas los Términos y la Política de privacidad."
  When he entrado y abro el selector de empresas
  Then el pie dice "© 2026 worKampo · Términos · Privacidad"
```

### En la entrada el idioma se elige arriba a la derecha con un control segmentado, y si fallan los textos el aviso sale en el toast

Último ticket: #304

```gherkin
@id:access-304-1
Example: Cambiar el idioma en la entrada sin perder el email escrito
  Given estoy en la página de entrada en español
  And he escrito mi email
  When elijo "EN" arriba a la derecha
  Then la página pasa a inglés sin recargar
  And mi email sigue escrito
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

Lo da al aceptar una invitación, si no lo tiene (#412, en `companies`). Se guarda sin espacios alrededor y llega a su ficha en cada empresa donde está.

Último ticket: #455

```gherkin
@id:access-455-5
Example: Entrar no pisa el nombre que escribí
  Given mi nombre es "Ana"
  When vuelvo a entrar, con email o con Google
  Then mi nombre sigue siendo "Ana"
```

### La tarjeta de la pantalla de entrada tiene una X («Cerrar») que vuelve a la web de worKampo; la pantalla de código no

Último ticket: #435

```gherkin
@id:access-435-1
Example: Volver a la landing desde la entrada
  Given la tarjeta de "/login"
  When pulso la X
  Then vuelvo a la landing
```

## Terms

- [user](../../../docs/glossary.md#user)
- [code (`altKey`)](../../../docs/glossary.md#code-altkey)
- [staff](../../../docs/glossary.md#staff)
- [company](../../../docs/glossary.md#company)

## Out of scope

- Empresas, miembros, roles e invitaciones: `companies`.
- `backoffice` no es un dominio: aplica reglas de otros dominios; la salud del sistema es operaciones.
- Mecanismos técnicos y documentación de plataforma (`docs/platform.md`, runbooks): fuera de las specs.
