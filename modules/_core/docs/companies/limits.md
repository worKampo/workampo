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

## Terms

- [company](../../../../docs/glossary.md#company)
- [member](../../../../docs/glossary.md#member)

## Out of scope

- Los límites contra el abuso, por minutos: no son de ninguna empresa y no se publican.
- Los planes y sus límites: [`billing`](../billing.md).
