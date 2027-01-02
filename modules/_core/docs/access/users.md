# Las cuentas en el backoffice

## Purpose

Cuando alguien pide ayuda, el equipo de worKampo busca su cuenta y ve en qué empresas está y con qué rol.

Lo usan el Propietario, los Administradores y Soporte del [backoffice](backoffice.md), todos igual. Nunca un cliente.

Antes de leer las reglas:

- Lo único que se cambia de una cuenta son sus límites. Lo demás solo se mira.
- La página es Clientes › Usuarios, en `/users` del backoffice, y funciona como [la de Empresas](../companies/backoffice.md).

## Rules

### El equipo de worKampo ve todas las cuentas

- De cada una se ve la persona con su email, sus empresas y su estado, que hoy es siempre «Activa».
- «Empresas» enseña la primera por nombre, «+N» si hay más, y debajo el rol de la persona en ella. «Ninguna» si no está en ninguna.
- Se busca por nombre o email, y la búsqueda se suma a los filtros: una empresa, tener alguna o ninguna, el idioma, y si pide más.
- Hay dos vistas, cada una con su cifra: «Piden más», quienes esperan respuesta a su petición de tener más empresas en propiedad; y «Todas», donde se abre. Quien pide más lo dice en su fila, como [una empresa](../companies/backoffice.md). Lo que pide una empresa no sale en las cuentas de su gente.
- Marcar cuentas no abre su ficha: deja imprimir las marcadas.

Último ticket: #829

```gherkin
@id:access-342-1
Example: Buscar una cuenta
  Given varias cuentas
  When busco "ana" en Usuarios
  Then veo las que coinciden, con sus empresas y su estado
```

### En la ficha no se cambian los datos de una cuenta

- Se abre en un panel con su propia dirección, que se puede enviar a otra persona del equipo.
- Arriba van su nombre y su email, que se copia con su icono. La primera pestaña, «Empresas (2)», tiene cuándo se registró y su idioma. El nombre y el idioma solo los cambia la persona, desde [Mi cuenta](account.md); el email no se puede cambiar.
- Debajo van todas sus empresas por nombre, con su rol en cada una. La fila entera abre la ficha de la empresa.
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

### «Límites» e «Historial» son los de la persona, no los de sus empresas

- «Límites», la última pestaña, dice cuántas empresas tiene en propiedad y cuántas puede tener. Avisa y se cambia como [en la ficha de una empresa](../companies/backoffice.md). «Ver en Configuración» abre la lista entera, que no se filtra por persona.
- «Historial» tiene los cambios de esos límites, con quién del equipo fue y el motivo.
- Un límite que la persona tiene solo dentro de una empresa sale en el historial de esa empresa, y se cambia en [Configuración](../companies/limits-backoffice.md).

Último ticket: #851

```gherkin
@id:companies-851-3
Example: Quitar la excepción de una persona
  Given "Pablo" tiene 4 empresas en propiedad, una excepción de 10, y el general es 3
  When quito la excepción desde su ficha con un motivo
  Then vuelve a valerle el general
  And conserva sus 4 empresas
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

- Ver sus intentos de entrada y sus sesiones, y bloquear la cuenta: no existe todavía.
