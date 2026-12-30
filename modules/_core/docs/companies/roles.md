# La página de roles

## Purpose

Empresa › Roles explica qué puede hacer cada rol y hasta dónde. Aquí está quién la ve, qué cuenta y cómo se ve en cada pantalla.

La usan todas las personas de la empresa: quien da accesos, para elegir el rol, y el resto, para saber qué puede hacer.

Antes de leer las reglas:

- Hay cuatro **roles**: Propietario, Administrador, Miembro y Lector. Un rol se tiene en una unidad y vale también para lo que tiene dentro.
- El **catálogo de permisos** es la lista de las acciones que un rol puede permitir. Lo que permite cada uno, con sus reglas, está en [permisos](permissions.md).

## Rules

### Qué puede hacer cada rol

#### Empresa › Roles enseña a cualquiera de la empresa qué puede hacer cada rol, en solo lectura y sacado del catálogo de permisos

- La ven todos, también Miembro y Lector: explica los roles y no dice quién tiene cada uno. Al pie, la frase que lleva a Equipo solo sale a quien puede abrir Equipo.
- Las filas van por áreas: La app, Equipo, Estructura y Empresa. Una acción nueva aparece sola y un módulo añade su área. Usar la app, salir de la empresa y ver la estructura no son acciones del catálogo: van en una lista fija. Pasar la propiedad y borrar la empresa comparten fila.
- Lo que se puede solo en parte se dice con palabras: «En su unidad y lo que tiene dentro», «Dentro de su unidad, no en ella», «Si su acceso es en toda la empresa», «Solo ver» y «Pasando antes la propiedad».
- En el ordenador es una tabla con los cuatro roles. En la tableta y el móvil se ve un rol cada vez, el que dice la dirección (`?tab=`). Empieza en Administrador, que no añade nada.
- Una acción puede llevar una nota debajo. Donde se ve un rol cada vez, también en el diálogo «Qué puede hacer», sale solo si ese rol puede hacerla, entera o en parte. En la tabla del ordenador sale siempre: la fila es de los cuatro roles.

Último ticket: #752

```gherkin
@id:companies-408-1
Example: Los cuatro roles en el ordenador
  When abro Empresa › Roles
  Then veo una tabla con Propietario, Administrador, Miembro y Lector
  And en "Crear, mover y desactivar unidades" el Administrador dice "Dentro de su unidad, no en ella"

@id:companies-408-2
Example: Un Lector también la ve
  Given soy Lector de la empresa
  When abro Empresa › Roles
  Then veo la tabla, sin el enlace a Equipo

@id:companies-408-3
Example: El rol elegido va en la dirección
  Given uso un móvil
  When elijo "Miembro" y recargo
  Then sigue elegido "Miembro"

@id:companies-408-4
Example: Una acción nueva no se queda fuera
  Given una acción del catálogo sin texto para esta página
  When se pasan los tests
  Then fallan y dicen cuál es

@id:companies-752-1
Example: Un rol que no puede invitar
  Given Empresa › Roles en un móvil
  When elijo "Miembro"
  Then "Invitar y dar o quitar accesos" lleva la ✗, sin ninguna nota debajo

@id:companies-752-2
Example: Un rol que sí puede invitar
  Given Empresa › Roles en un móvil
  When elijo "Administrador"
  Then debajo de "Invitar y dar o quitar accesos" sale su nota

@id:companies-752-3
Example: En el diálogo
  Given una persona con el rol "Lector"
  When abro "Qué puede hacer"
  Then la acción de invitar lleva la ✗, sin ninguna nota debajo
```

#### Al dar un acceso o invitar, un icono junto a cada rol cuenta qué puede hacer, sin salir de Equipo

- Está en cada acceso de una ficha, junto al rol de «Dar acceso» y en cada rol de «Invitar miembros», donde pulsarlo no cambia el rol elegido. También lo tiene quien solo mira la ficha.
- Abre un diálogo con lo que puede hacer ese rol, sacado de la misma lista que la página de roles. Un rol que la web no conoce no lleva icono.
- Abrirlo y cerrarlo no pierde nada de lo que se está escribiendo, y el foco vuelve al icono.
- «Ver todos los roles» abre la página de roles en otra pestaña, con ese rol elegido.

Último ticket: #732

```gherkin
@id:companies-732-1
Example: Desde un acceso de una ficha
  Given la ficha de Ana, con un acceso de Administrador
  When pulso el icono junto a "Administrador"
  Then veo qué puede hacer un Administrador
  And "Ver todos los roles" abre la página de roles

@id:companies-732-2
Example: Al invitar no cambia lo elegido
  Given invito con "Miembro" elegido y dos emails escritos
  When pulso el icono de "Administrador" y cierro el diálogo
  Then sigue elegido "Miembro" y los emails siguen escritos
  And el foco está en el icono de "Administrador"
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [role](../../../../docs/glossary.md#role)
- [member access](../../../../docs/glossary.md#member-access)
- [unit](../../../../docs/glossary.md#unit)

## Out of scope

- Lo que permite cada rol, y dar y quitar accesos: [permissions.md](permissions.md).
- Quién tiene cada rol: [members.md](members.md).
