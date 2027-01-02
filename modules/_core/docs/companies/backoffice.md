# Las empresas en el backoffice

## Purpose

El equipo de worKampo atiende a las empresas que usan la app. Aquí las ve todas, busca la que necesita y abre su ficha.

Lo usan el Propietario, los Administradores y Soporte del [backoffice](../access/backoffice.md), todos igual. Nunca un cliente.

Antes de leer las reglas:

- Aquí solo se mira: no se cambia nada de ninguna empresa. Sus límites se cambian en [Configuración](limits-backoffice.md).
- La página es Clientes › Empresas, en `/companies` del backoffice, y funciona como las demás tablas de la app.

## Rules

### El equipo de worKampo ve todas las empresas

- De cada una se ve su nombre con su dirección (`/c/…`), su propietario con su email, su estado y cuándo se creó. La columna «Personas» empieza oculta. El nombre del propietario abre [su cuenta](../access/users.md).
- Las más nuevas van primero. Se puede ordenar por cualquier columna.
- Hay tres vistas, cada una con su cifra: «Nuevas», creadas en los últimos 7 días; «Activas»; y «Todas», donde se abre. Las cifras cuentan todas las empresas, también con una búsqueda o un filtro puesto.
- Una empresa que su propietario está eliminando también sale, con el estado «Eliminándose». No cuenta en «Activas», y su filtro solo se ofrece cuando hay alguna.
- «Personas» cuenta a quienes ya están dentro, no a quienes tienen una invitación.
- Marcar empresas no abre su ficha: deja imprimir las marcadas.
- Aquí no se guardan vistas propias.

Último ticket: #342

```gherkin
@id:companies-336-1
Example: Ver las empresas
  Given soy de Soporte
  When abro Clientes › Empresas
  Then veo cada empresa con su propietario, su estado y cuándo se creó
  And las cifras de Nuevas, Activas y Todas
```

### Se busca por nombre, dirección o email del propietario

La búsqueda se suma a la vista y a los filtros: estado, creada en los últimos 7 días, y solo el propietario o con equipo.

Último ticket: #336

```gherkin
@id:companies-336-2
Example: Buscar entre las nuevas
  Given "Northwind Logistics" se creó ayer y "Northwind Sur" hace un mes
  When busco "north" en la vista Nuevas
  Then solo sale "Northwind Logistics"
```

### La ficha de una empresa solo se lee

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

- Suspender una empresa, pasar su propiedad, ver sus invitaciones, su historial o lo que usa de sus límites, y entrar como ella: no existe todavía.
- Cambiar sus límites: [limits-backoffice.md](limits-backoffice.md).
