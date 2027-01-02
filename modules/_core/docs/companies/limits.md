# Companies: limits

Los temas de la carpeta: [README](README.md#los-temas).

## Purpose

Cuánto puede tener cada empresa y cada persona, y qué pasa al llegar.

## Rules

#### Cada límite tiene una cifra general, y una empresa o una persona puede tener la suya

- Los límites y su primera cifra:

| Qué se cuenta                                                                                                                | Cifra | Quién puede tener otra                           |
| ---------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------ |
| Las personas de una empresa, con sus invitaciones pendientes                                                                 | 25    | Una empresa                                      |
| Los lugares de su estructura, también los desactivados; la empresa no cuenta                                                 | 200   | Una empresa                                      |
| Las empresas de las que una persona es propietaria, menos las que se están eliminando; estar en la de otra persona no cuenta | 3     | Una persona                                      |
| Las vistas que una persona guarda en cada tabla                                                                              | 20    | Una empresa, o una persona dentro de una empresa |

- Solo worKampo los cambia, [desde el backoffice](limits-backoffice.md): la cifra general o la de alguien. Vale la más cercana: la de la persona en esa empresa, después la de la empresa o la de la persona, y después la general. «Sin límite» también es un valor.
- El aviso sale solo al llegar, donde se iba a añadir y en lugar del formulario. Dice cuántos hay y qué se puede hacer.
- Si se añaden varios a la vez y no caben todos, no entra ninguno.
- Recibir una empresa cuenta como crearla: quien está en su límite de empresas en propiedad no puede recibir otra ([settings.md](settings.md)).
- Bajar un límite no borra nada: quien tiene más lo conserva todo y no puede añadir.
- Dos personas que añaden a la vez pueden pasarse en uno: no importa. Al invitar no pasa, porque van varias juntas ([invitations.md](invitations.md)).
- Al eliminar una empresa se eliminan sus cifras propias.

Último ticket: #827

```gherkin
@id:companies-827-7
Example: La cifra de una persona en una empresa vale antes que la de la empresa
  Given el límite general de vistas guardadas es 20, el de "Northwind Logistics" 30, y "Sara" no tiene límite en ella
  Then "Sara" guarda las que quiera en "Northwind Logistics", y 20 en "Granja Sur"
```

### Quien llega a un límite puede pedir más

- Lo pide quien puede añadir, donde iba a hacerlo: cuánto necesita en total, que tiene que ser más que su límite, y para qué, que es opcional.
- Más personas y más lugares los pide la empresa; más empresas en propiedad, la persona. Las vistas guardadas no se piden: se borra una.
- Hay una petición a la vez por límite. Mientras espera, quien llega al aviso lee quién la hizo y cuándo, y no puede enviar otra. Si quien la hizo solo está en otra rama, lee que alguien ya pidió más, sin su nombre.
- Si worKampo lo amplía, se vuelve a poder añadir, sin más aviso. Si lo deja como está, quien llega al aviso lee el motivo y puede volver a pedir. Ese motivo deja de salir si el límite cambia después, aunque luego vuelva a la misma cifra.
- Pedir no cambia nada de la empresa, así que no queda en su [historial](history.md). En el de la ficha del backoffice queda la respuesta.
- En la API se pide con `POST /api/t/:slug/requests`, o `POST /api/requests` para lo de la persona. Una segunda responde 409 `companies.already_requested`.
- Cómo responde el equipo: [desde el backoffice](limits-backoffice.md).
- Al eliminar la empresa o la persona se eliminan sus peticiones.

Último ticket: #829

```gherkin
@id:companies-829-1
Example: Pedir más lugares
  Given "Sol Bakery" está en su límite de 3 lugares
  When "Nora" pide 10 para abrir dos fincas
  Then lee que su petición está enviada
  And el equipo ve en el backoffice quién pide, cuánto y para qué

@id:companies-829-2
Example: No se pide dos veces
  Given la petición de "Nora" sigue sin respuesta
  When "Lucía" intenta añadir otro lugar en "Sol Bakery"
  Then lee que "Nora" ya pidió más
  And no puede enviar otra petición

@id:companies-829-5
Example: Una persona pide más empresas
  Given "Marta" está en su límite de empresas en propiedad
  When pide más desde Crear empresa
  Then la petición sale en su ficha de Usuarios, y no en la de ninguna empresa
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [member](../../../../docs/glossary.md#member)

## Out of scope

- Los límites contra el abuso, por minutos: no son de ninguna empresa y no se publican.
- Los planes y sus límites: [`billing`](../billing.md).
