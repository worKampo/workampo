# Las empresas en el backoffice

## Purpose

El equipo de worKampo atiende a las empresas que usan la app. Aquí las ve todas, busca la que necesita y abre su ficha.

Lo usan el Propietario, los Administradores y Soporte del [backoffice](../access/backoffice.md), todos igual. Nunca un cliente.

Antes de leer las reglas:

- Lo único que se cambia de una empresa son sus límites, en su ficha o en [Configuración](limits-backoffice.md). Lo demás solo se mira.
- La página es Clientes › Empresas, en `/companies` del backoffice, y funciona como las demás tablas de la app.

## Rules

### El equipo de worKampo ve todas las empresas

- De cada una se ve su nombre con su dirección (`/c/…`), su propietario con su email, su estado y cuándo se creó. La columna «Personas» empieza oculta. El nombre del propietario abre [su cuenta](../access/users.md).
- Las más nuevas van primero. Se puede ordenar por cualquier columna.
- Hay cuatro vistas, cada una con su cifra: «Piden más», las que esperan respuesta a su petición de un límite mayor; «Nuevas», creadas en los últimos 7 días; «Activas»; y «Todas», donde se abre. Las cifras cuentan todas las empresas, también con una búsqueda o un filtro puesto.
- Una empresa que su propietario está eliminando también sale, con el estado «Eliminándose». No cuenta en «Activas», y su filtro solo se ofrece cuando hay alguna.
- La que pide más lo dice en su fila, junto a su estado: «Pide más». Se quita al responderle, no al mirarla.
- «Personas» cuenta a quienes ya están dentro, no a quienes tienen una invitación.
- Marcar empresas no abre su ficha: deja imprimir las marcadas.
- Aquí no se guardan vistas propias.

Último ticket: #829

```gherkin
@id:companies-336-1
Example: Ver las empresas
  Given soy de Soporte
  When abro Clientes › Empresas
  Then veo cada empresa con su propietario, su estado y cuándo se creó
  And las cifras de Piden más, Nuevas, Activas y Todas
```

### Se busca por nombre, dirección o email del propietario

La búsqueda se suma a la vista y a los filtros: estado, creada en los últimos 7 días, solo el propietario o con equipo, y si pide más.

Último ticket: #829

```gherkin
@id:companies-336-2
Example: Buscar entre las nuevas
  Given "Northwind Logistics" se creó ayer y "Northwind Sur" hace un mes
  When busco "north" en la vista Nuevas
  Then solo sale "Northwind Logistics"
```

### En la ficha no se cambian los datos ni los accesos de una empresa

- Se abre en un panel con su propia dirección, que se puede copiar y enviar a otra persona del equipo. Lleva el código de la empresa, así que sigue valiendo si la empresa cambia de dirección.
- «Ficha» tiene su estado, cuándo se creó, su idioma y quién es su propietario, con su email; su fila abre su cuenta.
- «Personas (8)» lleva su número, las busca por nombre o email y enseña las 5 primeras; «Ver N más» trae el resto ahí mismo. De cada una se ve el rol de su acceso más alto, o «Sin acceso» si no tiene ninguno, y si está desactivada. «Ver las N en Usuarios» abre [sus cuentas](../access/users.md).
- Los accesos los cambia la propia empresa, desde [Equipo](members.md).
- Si la empresa no existe, el panel lo dice. Si lo que falla es la lista, la ficha de la dirección se abre igual.

Último ticket: #342

```gherkin
@id:companies-336-3
Example: Las personas de una empresa
  Given "Northwind Logistics" tiene 8 personas
  When abro su ficha y paso a Personas
  Then veo las 5 primeras y "Ver 3 más"
  And no hay nada con lo que cambiar sus accesos
```

### «Límites» dice lo que usa la empresa, y ahí mismo se cambia

- Es la última pestaña. De cada límite se ve lo que usa la empresa, la cifra que le vale y si es la general o una excepción. Las invitaciones pendientes cuentan como personas, igual que al invitar.
- Las vistas guardadas se cuentan por persona y tabla, así que de ellas solo se ve la cifra.
- Desde el 80 % la pestaña lleva un aviso, y otro cuando algo está lleno; en la lista de empresas no sale ninguno de los dos. Si la empresa pide más, lleva un punto, y dentro está [su petición](limits-backoffice.md#a-quien-pide-más-se-le-amplía-o-se-le-responde-por-qué-no).
- Crear una excepción, cambiarla o quitarla es lo mismo aquí que en [Configuración](limits-backoffice.md): los mismos diálogos, con su motivo, para los tres papeles. El límite general no se cambia desde una ficha.
- «Ver en Configuración» abre esa lista solo con las excepciones de la empresa.

Último ticket: #851

```gherkin
@id:companies-851-1
Example: Subir el límite desde la ficha
  Given soy de Soporte, el límite general de personas es 3 y "Northwind" está llena
  When le pongo 10 desde su ficha con un motivo
  Then puede invitar hasta 10, y la excepción sale en Configuración
  And su Historial dice quién fue y por qué

@id:companies-851-2
Example: Cerca del límite
  Given "Northwind" usa 8 de 10 personas
  When abro su ficha
  Then la pestaña Límites lleva un aviso
```

### «Historial» junta lo que hace su gente y lo que hace el soporte

- Van los últimos primero: 5, y «Ver N más» hasta los 50 últimos.
- De lo que hizo el soporte se ve qué persona del equipo fue y el motivo. También salen los cambios de los límites de la empresa, y los de una persona solo en esa empresa.
- La empresa, en [su historial](history.md), no ve quién del soporte fue, ni el motivo, ni los cambios de sus límites.

Último ticket: #851

```gherkin
@id:companies-851-4
Example: Todo junto, por fecha
  Given el propietario de "Northwind" le cambió el nombre entre dos visitas del soporte
  When abro su Historial
  Then veo las tres cosas por fecha
  And de las visitas, quién del equipo fue y por qué
```

### Con una sesión de la app no se ve ninguna empresa de otro

Cada petición comprueba que quien pregunta está en el equipo de worKampo.

Último ticket: #336

```gherkin
@id:companies-336-4
Example: Una sesión de la app no vale
  Given tengo sesión en la app y no en el backoffice
  When pido las empresas del backoffice
  Then la respuesta es 401, sin ningún dato
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [staff](../../../../docs/glossary.md#staff)

## Out of scope

- Suspender una empresa, pasar su propiedad, ver sus invitaciones y entrar como ella: no existe todavía.
- Las reglas de cada cambio de un límite: [limits-backoffice.md](limits-backoffice.md).
