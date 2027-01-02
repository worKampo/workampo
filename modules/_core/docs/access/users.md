# Las cuentas en el backoffice

## Purpose

Cuando alguien pide ayuda, el equipo de worKampo busca su cuenta y ve en qué empresas está, con qué rol, y qué pasa cuando intenta entrar.

Lo usan el Propietario, los Administradores y Soporte del [backoffice](backoffice.md), todos igual. Nunca un cliente.

Antes de leer las reglas:

- Aquí solo se mira: no se cambia nada de ninguna cuenta.
- La página es Clientes › Usuarios, en `/users` del backoffice, y funciona como [la de Empresas](../companies/backoffice.md).

## Rules

### El equipo de worKampo ve todas las cuentas

- De cada una se ve la persona con su email, sus empresas y su estado, que hoy es siempre «Activa».
- «Empresas» enseña la primera por nombre, «+N» si hay más, y debajo el rol de la persona en ella. «Ninguna» si no está en ninguna.
- Se busca por nombre o email, y la búsqueda se suma a los filtros: una empresa, tener alguna o ninguna, y el idioma.
- Marcar cuentas no abre su ficha: deja imprimir las marcadas.

Último ticket: #342

```gherkin
@id:access-342-1
Example: Buscar una cuenta
  Given varias cuentas
  When busco "ana" en Usuarios
  Then veo las que coinciden, con sus empresas y su estado
```

### La ficha de una cuenta solo se lee

- Se abre en un panel con su propia dirección, que se puede enviar a otra persona del equipo.
- Tiene su nombre, su email, que se copia con su icono, cuándo se registró y su idioma. El nombre y el idioma solo los cambia la persona, desde [Mi cuenta](account.md); el email no se puede cambiar.
- Lleva dos pestañas, «Empresas» y «Acceso», cada una con su dirección. Los datos de la cuenta van en la primera.
- Debajo de ellos van todas sus empresas por nombre, con su rol en cada una. La fila entera abre la ficha de la empresa.
- Una empresa donde la persona está desactivada también sale, señalada.
- Si la cuenta no existe, el panel lo dice. Si lo que falla es la lista, la ficha de la dirección se abre igual.

Último ticket: #342

```gherkin
@id:access-342-2
Example: Los datos de la persona no se editan
  Given la ficha de "Ana"
  Then veo su nombre, su email, su idioma y sus empresas
  And no hay nada con lo que cambiarlos
```

### «Acceso» enseña cómo entra una cuenta

- Tiene sus últimos intentos de entrada y sus sesiones activas, lo más nuevo primero: 5 de cada y «Ver N más», hasta los 50 últimos.
- De cada intento se ve cómo fue (código o Google), desde dónde, cuándo y en qué quedó:
  - «Entró».
  - «Fallido»: el último código que escribió no valía. Si luego escribe el bueno, pasa a «Entró».
  - «Caducado»: pasó el tiempo del código sin usarlo.
  - «Pendiente»: el código aún vale y no se ha usado.
- «Desde dónde» es el navegador, el sistema y la ciudad aproximada. Nunca la dirección IP. Lo que no se sabe no se enseña.
- Una sesión cerrada o caducada no sale.
- Qué se guarda de cada intento, y hasta cuándo, está en [Entrar](sign-in.md).

Último ticket: #849

```gherkin
@id:access-849-1
Example: Dos códigos sin usar
  Given "Ana" pidió ayer dos códigos y no usó ninguno
  When abro "Acceso" en su ficha
  Then veo los dos intentos "Caducado", con su navegador y su hora

@id:access-849-5
Example: Solo las sesiones activas
  Given "Ana" tiene una sesión activa, otra cerrada y otra caducada
  When abro "Acceso" en su ficha
  Then veo solo la activa
```

### De una empresa se llega a sus personas

- El propietario de una empresa, en la lista de Empresas y en su ficha, abre su cuenta sobre la lista de esa empresa.
- «Ver las N en Usuarios», bajo las personas de la empresa, abre la lista solo con ellas.
- Salen también las personas desactivadas y las que no tienen acceso, no quienes ya se fueron.

Último ticket: #342

```gherkin
@id:access-342-3
Example: Las cuentas de una empresa
  Given "Northwind" con una persona desactivada y otra que ya se fue
  When filtro Usuarios por "Northwind"
  Then sale la desactivada y no la que se fue

@id:access-342-5
Example: De una empresa a sus personas
  Given "Northwind" con 8 personas
  When pulso "Ver las 8 en Usuarios" en su ficha
  Then se abre Usuarios con esas 8 cuentas
```

### Con una sesión de la app no se ve ninguna cuenta de otro

Cada petición comprueba que quien pregunta está en el equipo de worKampo.

Último ticket: #342

```gherkin
@id:access-342-4
Example: Una sesión de la app no vale
  Given tengo sesión en la app y no en el backoffice
  When pido las cuentas del backoffice
  Then la respuesta es 401, sin ningún dato
```

## Terms

- [user](../../../../docs/glossary.md#user)
- [staff](../../../../docs/glossary.md#staff)
- [company](../../../../docs/glossary.md#company)

## Out of scope

- Bloquear la cuenta, cerrar sus sesiones, su historial y sus límites: no existe todavía.
