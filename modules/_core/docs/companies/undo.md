# Deshacer un cambio

## Purpose

Deshacer devuelve un dato a como estaba antes de un cambio. Sirve para arreglar un error sin tener que recordar qué ponía.

Lo usa quien tiene permiso para hacer ese mismo cambio, aunque lo hiciera otra persona.

Antes de leer las reglas:

- Hay dos sitios: el **aviso** que sale al guardar, durante unos segundos, y la ficha del cambio en el **historial**, sin límite de tiempo.
- Solo se deshace el **último** cambio de cada dato. Si alguien lo ha cambiado después, ya no.
- No todo se deshace. Desde los dos sitios, el nombre y el tipo de una unidad; los accesos, solo desde el aviso.

Dónde se ven los cambios pasados está en [Historial](history.md).

## Rules

### Desde el aviso

```gherkin
@issue(#662)
Rule: Un cambio recién guardado se deshace desde su aviso
# El aviso del guardado lleva «Deshacer», dura 8 segundos y no se va mientras se señala o tiene el foco; funciona aunque se haya cerrado la ficha. Los demás avisos de éxito siguen en 4.
# Lo llevan el nombre y el tipo de una unidad, y dar, cambiar o quitar un acceso (#413), que se deshace solo desde el aviso.
# No pregunta antes, porque deshacer también se puede deshacer. Al deshacer sale «Cambio deshecho», sin otro «Deshacer», el campo muestra el valor y el foco vuelve a él si sigue en pantalla y no está ya en otro sitio.
# Si falla: «No se ha podido deshacer. Vuelve a intentarlo.», con «Reintentar». Si el dato cambió después: «No se ha deshecho: ha cambiado después.», sin «Reintentar», y la vista se actualiza.

  @id:companies-662-1
  Example: Desde el aviso
    Given una unidad que se llama "Finca Norte"
    When cambio su nombre a "Finca Nrote" y pulso "Deshacer" en el aviso
    Then se llama otra vez "Finca Norte" y el campo lo muestra
    And el historial dice "Renombró la unidad" y "Deshizo el cambio de nombre"

  @id:companies-662-7
  Example: Tiempo para verlo
    When guardo un cambio
    Then el aviso con "Deshacer" dura 8 segundos, y no se va mientras lo señalo o tiene el foco
```

### Desde el historial

```gherkin
@issue(#662)
Rule: Un cambio se deshace también desde el historial, solo si es el último de ese dato
# Deshacer es una sola operación del servidor, la misma desde el aviso y desde el historial: vuelve a poner el valor de antes con los permisos de ahora, las comprobaciones y el límite de cambios de una edición normal. No exige poder ver el historial. Sin límite de tiempo, y también lo que hizo otra persona.
# Solo el último cambio de cada dato: si después hubo otro, aunque el valor haya vuelto a ser el mismo, ya no. Si dos personas lo deshacen a la vez, una lo hace y la otra recibe el rechazo.
# Se deshacen el nombre y el tipo de una unidad. Los accesos, solo desde el aviso. Crear, mover, desactivar y reactivar una unidad y crear la empresa no se deshacen.
# En la ficha, «Deshacer» va al final; sale solo donde se puede, sin explicar por qué no donde no. No pregunta antes y, al pulsarlo, se va y el foco pasa al título.
# Deshacer deja su propia entrada, «Deshizo el cambio de nombre» o «de tipo», con un enlace al cambio que deshizo; también se puede deshacer.

  @id:companies-662-2
  Example: Desde el historial, un cambio de otra persona
    Given Marc cambió ayer el nombre de "Oficina Centro" a "Oficina Norte"
    When abro ese cambio en Empresa › Historial y pulso "Deshacer"
    Then la unidad se llama "Oficina Centro"
    And el historial dice "Deshizo el cambio de nombre", con un enlace al cambio de Marc
    And el cambio de Marc ya no tiene "Deshacer"

  @id:companies-662-3
  Example: Ha cambiado después
    Given después de ese cambio alguien le puso "Oficina Este"
    When abro el cambio de Marc
    Then no hay "Deshacer"

  @id:companies-662-4
  Example: Cambia mientras lo miro
    Given tengo abierto un cambio con "Deshacer"
    And otra persona cambia ese dato
    When pulso "Deshacer"
    Then no se cambia nada y el aviso dice "No se ha deshecho: ha cambiado después."

  @id:companies-662-5
  Example: Deshacer lo deshecho
    Given he deshecho un cambio de nombre
    When abro "Deshizo el cambio de nombre" y pulso "Deshacer"
    Then vuelve el nombre que había puesto el cambio original

  @id:companies-662-6
  Example: Sin permiso
    Given veo el historial, pero no puedo editar esa unidad
    When abro un cambio de su nombre
    Then no hay "Deshacer"

  @id:companies-662-8
  Example: Un cambio que no se deshace
    When abro "Movió la unidad" en el historial
    Then no hay "Deshacer"
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [unit](../../../../docs/glossary.md#unit)
- [role](../../../../docs/glossary.md#role)
- [assignment](../../../../docs/glossary.md#assignment)

## Out of scope

- Cómo se deshace un cambio de accesos: [permissions.md](permissions.md), y en una invitación, [invitations.md](invitations.md).
- Volver atrás lo que no lleva «Deshacer», como mover o desactivar una unidad: [units.md](units.md).
