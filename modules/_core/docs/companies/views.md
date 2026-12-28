# Las vistas de una tabla

## Purpose

Una vista es una forma de mirar una tabla: qué filtros tiene puestos, en qué orden sale y qué columnas enseña. Sirve para volver con un clic a lo que se mira a menudo, sin montarlo otra vez.

Las usa quien trabaja con las tablas principales de una empresa: Estructura, Equipo e Historial.

Antes de leer las reglas:

- Las **predefinidas** vienen con la app y son iguales para todos. Las cifras de encima de una tabla son vistas de estas.
- Las **guardadas** las crea cada persona, y solo las ve ella.
- Cambiar un filtro no cambia la vista: queda «con cambios» hasta que se guardan o se quitan.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Qué se puede filtrar en cada tabla está en su tema: [Estructura](units.md), [Equipo](members.md) e [Historial](history.md).

## Rules

### Las predefinidas

```gherkin
@issue(#396)
Rule: Las tablas principales de una página tienen vistas predefinidas: cada cifra es una vista, y un botón de vistas dice cuál está activa y si tiene cambios
# Estructura tiene cuatro: «Unidades activas» (la de inicio), «Unidades sin administrador» (solo para quien ve esa cifra), «Unidades desactivadas» y «Todas las unidades». Equipo tiene dos: «Todos los miembros» (la de inicio) y «Propietarios y administradores». El Historial tiene una, «Todos los cambios».

  @id:companies-396-1
  Example: Una cifra es una vista
    Given abro Empresa › Estructura
    When elijo la cifra "Unidades sin administrador"
    Then la tabla se filtra, y el botón de vistas dice "Unidades sin administrador"
    And el botón de filtros dice "Filtros de la vista: …" con su cifra hueca

  @id:companies-396-2
  Example: En la vista de inicio, solo el icono
    Given abro Empresa › Estructura sin nada en la URL
    Then el botón de vistas es solo el icono, y "Unidades activas" es la vista marcada en su menú

  @id:companies-396-3
  Example: Editar una vista
    Given estoy en la vista "Unidades desactivadas"
    When cambio un filtro
    Then el botón de vistas lleva el punto naranja, y el de filtros dice "Filtros: …" con su cifra rellena
    When elijo "Restablecer vista"
    Then vuelven los filtros de la vista y el punto desaparece

  @id:companies-396-4
  Example: Quitar la vista
    Given estoy en "Unidades desactivadas" con una búsqueda escrita
    When pulso la X "Quitar la vista"
    Then vuelvo a "Unidades activas", sin búsqueda ni cambios

  @id:companies-396-5
  Example: Una tabla sin vistas propias
    Given abro Empresa › Historial
    Then su botón de vistas ofrece una sola, "Todos los cambios"
    And "Restablecer tabla" ya no está en el menú "…"

  @id:companies-396-6
  Example: La URL
    Given estoy en "Todas las unidades" con una búsqueda escrita
    When recargo la página
    Then veo la misma vista con la misma búsqueda, y la URL solo lleva `view=` y lo que difiere de la vista

  @id:companies-396-7
  Example: En el móvil
    Given abro Empresa › Estructura en un móvil
    When elijo "Unidades desactivadas" en el botón de vistas
    Then el botón, con el nombre de la vista, baja a su propia línea bajo la barra
```

### Las guardadas

```gherkin
@issue(#356)
Rule: Cada persona guarda sus propias vistas de una tabla, las renombra y las elimina, y vuelve a la última que usó
# Una vista guarda todo lo que controla la tabla: filtros, búsqueda, orden, columnas visibles y tamaño de página. Son de cada persona, empresa y tabla: hoy, Estructura, Equipo e Historial. Salen en el menú de vistas en «Guardadas», después de «Predefinidas»; con alguna guardada, el botón de vistas lleva siempre el nombre de la actual.
# Guardar está en gris mientras no haya cambios. El nombre es obligatorio («Escribe un nombre para la vista»), de 40 caracteres como mucho, y no repite el de otra vista de la tabla, tampoco el de una predefinida, sin distinguir mayúsculas. Las predefinidas no se renombran ni se eliminan.
# Se recuerda la última vista usada, predefinida o guardada, no sus cambios sin guardar. Un enlace con `view=`, o con cualquier otra cosa en la dirección (también un registro abierto, cuya fila esa vista podría no enseñar), manda sobre ella: compartirlo o recargar enseña la misma tabla, y cambiarla ahí no sustituye a la última usada: solo lo hace usar otra vista, elegida en el menú o abierta con un enlace que la nombra; si ya no existe, se entra en la de inicio.
# Lo que una vista guardada nombra y la tabla ya no tiene (un valor, una columna) se ignora. El tope de vistas por persona y tabla es configuración del entorno. Guardar, cambiar o eliminar una vista no deja entrada en el historial de la empresa.

  @id:companies-356-1
  Example: Guardar una vista
    Given he filtrado Empresa › Estructura por un tipo
    When elijo "Guardar vista…" y la llamo "Mis almacenes"
    Then "Mis almacenes" sale en "Guardadas" y es la vista actual, sin cambios

  @id:companies-356-2
  Example: El nombre de una vista se valida
    Given ya tengo la vista "Mis almacenes"
    When guardo otra como "mis ALMACENES"
    Then veo "Ya hay una vista con ese nombre" y no se guarda

  @id:companies-356-3
  Example: Guardar los cambios o una vista nueva
    Given estoy en "Mis almacenes" y cambio el orden
    When elijo "Guardar cambios"
    Then la vista queda con el orden nuevo
    And con otro cambio, "Guardar como nueva…" crea otra y "Mis almacenes" no cambia

  @id:companies-356-4
  Example: Eliminar una vista
    Given estoy en "Mis almacenes"
    When elijo "Eliminar vista" y confirmo
    Then desaparece de "Guardadas" y vuelvo a la vista de inicio

  @id:companies-356-5
  Example: Las vistas guardadas son de cada persona y de cada empresa
    Given he guardado "Mis almacenes" en "Northwind Logistics"
    Then otra persona de "Northwind Logistics" no la ve, ni yo en "Granja Sur"
    And quien abre un enlace con mi vista ve la de inicio, sin error

  @id:companies-356-6
  Example: Se entra con la última vista usada
    Given la última vista que usé en Estructura es "Mis almacenes"
    When abro Estructura desde otro equipo, sin `?view=`
    Then entro en "Mis almacenes", sin cambios pendientes

  @id:companies-356-7
  Example: Una vista que envejece
    Given "Mis almacenes" filtra por un valor que ya no existe
    When la abro
    Then se ignora esa parte y se aplica el resto, sin error

  @id:companies-356-8
  Example: El tope de vistas guardadas
    Given tengo el máximo de vistas guardadas en esta tabla
    Then "Guardar vista…" está desactivado y su tooltip dice por qué

  @id:companies-356-9
  Example: Quien sale de la empresa pierde sus vistas
    Given "Ana" tiene vistas guardadas en "Northwind Logistics"
    When termina su salida de la empresa
    Then sus vistas de esa empresa ya no existen
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [member](../../../../docs/glossary.md#member)
- [unit](../../../../docs/glossary.md#unit)

## Out of scope

- Las columnas, los filtros y las cifras de cada tabla: [units.md](units.md), [members.md](members.md) e [history.md](history.md).
- La lista de «Mis empresas»: [company.md](company.md).
