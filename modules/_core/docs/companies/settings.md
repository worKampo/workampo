# Los ajustes de la empresa

## Purpose

Empresa › Ajustes es la página donde se cambian los datos de la empresa: su nombre y su idioma por defecto. Aquí está quién la abre, qué se cambia en ella y a quién le llega.

La usan el Propietario y los administradores de toda la empresa. Lo que cambian lo ven todas las personas de la empresa.

Antes de leer las reglas:

- El **nombre** y el **idioma por defecto** se eligen al crear la empresa. Su dirección y su código son otra cosa, y no cambian con ellos.
- El **idioma por defecto** es el de quien no ha elegido uno en su cuenta. Quien lo ha elegido sigue con el suyo.
- Cada dato se guarda solo, sin un botón para toda la página.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

## Rules

### Quién los cambia

#### Solo el Propietario y los administradores de toda la empresa abren Ajustes y cambian sus datos

- «Ajustes» es siempre la última página de «Empresa» en el menú. La página se titula «Ajustes de Empresa», y así sale también en «Recientes».
- Quien no puede cambiarlos no la ve en el menú, y su dirección le dice «No tienes acceso a esto». Para quien no es de la empresa, no existe.

Último ticket: #303

```gherkin
@id:companies-303-4
Example: La última página de Empresa
  Given soy propietario o administrador de toda la empresa
  When abro "Empresa" en el menú
  Then "Ajustes" es su última página

@id:companies-303-5
Example: Quien no puede cambiarlos
  Given soy miembro, o administrador solo de "Sede Norte"
  Then "Empresa" no lleva "Ajustes" y su dirección dice "No tienes acceso a esto"
  And una petición que cambia el nombre o el idioma se rechaza sin cambiar nada
```

### El nombre

#### El nombre se guarda al pulsar Enter o al salir del campo, y llega a todos los sitios donde sale la empresa

- Sigue las mismas reglas que al crear la empresa: de 1 a 80 caracteres. Uno que no vale se queda en el campo, que dice por qué.
- Quien lo cambia lo ve en el momento en el menú. También cambia en el selector de empresas, en «Elige una empresa» y en la raíz de Estructura.
- La dirección y el código de la empresa no cambian.
- No lleva «Deshacer»: se vuelve a cambiar en su campo, y el historial dice cuál era el de antes.
- Su entrada en el historial puede tardar unos segundos; si algo falla al guardarla, llega con el repaso diario. Nunca hay una entrada de un cambio que no se hizo.

Último ticket: #303

```gherkin
@id:companies-303-1
Example: Cambiar el nombre
  Given soy propietario de "Northwind"
  When en Empresa › Ajustes cambio el nombre a "Northwind Logistics" y pulso Enter
  Then un aviso dice "Nombre guardado"
  And el menú, el selector de empresas y la raíz de Estructura dicen "Northwind Logistics"
  And la dirección de la empresa no cambia

@id:companies-303-2
Example: Dejarlo como estaba
  Given he cambiado el nombre sin guardarlo
  When pulso Esc
  Then vuelve el nombre guardado y no se guarda nada

@id:companies-303-3
Example: Un nombre vacío
  When dejo el nombre vacío y pulso Enter
  Then no se guarda y el campo dice por qué

@id:companies-303-6
Example: El cambio queda en el historial
  Given he cambiado el nombre de "Northwind" a "Northwind Logistics"
  Then Empresa › Historial tiene la entrada, con quién, cuándo y los dos nombres
```

### El idioma por defecto

#### El idioma por defecto se guarda al elegirlo y solo lo nota quien no ha elegido uno en su cuenta

- Quien no ha elegido idioma ve el nuevo la próxima vez que carga la app: nunca cambia mientras trabaja.
- Si quien lo cambia tampoco ha elegido el suyo, su app pasa a ese idioma en el momento.
- Si no se puede guardar, sigue marcado el anterior y el aviso ofrece «Reintentar».
- El cambio y su entrada en el historial se guardan a la vez. No lleva «Deshacer».

Último ticket: #303

```gherkin
@id:companies-303-7
Example: Cambiar el idioma por defecto
  Given soy administrador de toda la empresa, que tiene el español por defecto
  When elijo "EN" en "Idioma por defecto"
  Then se guarda al momento y un aviso dice "Idioma por defecto guardado"
  And un miembro que no ha elegido idioma ve la app en inglés la próxima vez que la carga
  And Empresa › Historial tiene la entrada, con quién, cuándo y los dos idiomas

@id:companies-303-8
Example: Quien eligió el suyo lo conserva
  Given "Ana" eligió catalán en su cuenta
  When la empresa cambia su idioma por defecto a inglés
  Then "Ana" sigue viendo la app en catalán

@id:companies-303-9
Example: Sin conexión
  Given no hay conexión
  When elijo otro idioma
  Then sigue marcado el anterior y el aviso lo dice, con "Reintentar"
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [role](../../../../docs/glossary.md#role)
- [slug](../../../../docs/glossary.md#slug)
- [code (`altKey`)](../../../../docs/glossary.md#code-altkey)

## Out of scope

- Elegir el nombre y el idioma al crear la empresa: [company.md](company.md).
- El idioma de cada persona: [pages.md](pages.md).
- Qué permite cada rol: [permissions.md](permissions.md).
- Leer los cambios: [history.md](history.md).
