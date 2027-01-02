# Cambiar los límites desde el backoffice

## Purpose

El equipo de worKampo cambia aquí cuánto puede tener cada empresa y cada persona, sin publicar una versión: la cifra de todos, o una excepción para alguien.

Lo usan el Propietario, los Administradores y Soporte del [backoffice](../access/backoffice.md). Nunca un cliente.

Antes de leer las reglas:

- Un **límite general** vale para todos. Una **excepción** es la cifra propia de una empresa, de una persona, o de una persona en una empresa, y manda sobre el general.
- Qué límites hay, para quién puede ser cada excepción y qué pasa al llegar está en [límites](limits.md).
- Las excepciones de una [empresa](backoffice.md) o de una [persona](../access/users.md) se cambian también desde su ficha, con los mismos diálogos.
- La página es Plataforma › Configuración, en `/settings` del backoffice, y funciona como las demás tablas de la app.

## Rules

### La lista tiene una fila por límite general y otra por excepción

- Los generales están siempre, aunque nadie los haya cambiado. Las excepciones de cada uno van debajo del suyo.
- De cada fila se ve el límite, para quién es, su cifra, y su último cambio: el motivo, quién y cuándo.
- Se busca por el nombre del límite, en cualquiera de los tres idiomas, por la empresa o por la persona. Se filtra por límite, por para quién es y por empresa.
- Hay tres vistas: toda la configuración, solo los generales y solo las excepciones. Aquí no se guardan vistas propias.

Último ticket: #828

### Una excepción se crea, se cambia y se quita; un general solo se cambia

- Una cifra es un número entero, o «Sin límite».
- Al crear una excepción solo se ofrece para quién puede ser ese límite. La empresa y la persona se buscan escribiendo. En una empresa solo se ofrece a quien está en ella.
- Si ya tiene una, el formulario lo dice y lleva a ella: nunca hay dos iguales.
- Al quitar una excepción vuelve a valer el general.

Último ticket: #828

```gherkin
@id:companies-828-2
Example: Quitar una excepción
  Given "Northwind Logistics" tiene una excepción de 50 personas, y el general es 25
  When la quito con un motivo
  Then vuelve al general
  And conserva a todas sus personas, pero no puede invitar a otra si ya tiene 25 o más

@id:companies-828-5
Example: Sin límite
  Given "Sara" lleva las empresas de sus clientes
  When pongo «Sin límite» en sus empresas en propiedad
  Then puede crear las que necesite
```

### Cada cambio pide un motivo y vale al momento

- Sin motivo no se guarda. Si el cambio no se puede guardar, lo escrito sigue ahí.
- Bajar una cifra no borra nada, y el diálogo lo dice.
- El diálogo no se cierra al pulsar fuera, para no perder lo escrito.
- Si otra persona del equipo ha cambiado ese límite mientras tanto, no se guarda ni se quita nada: se avisa de la cifra que hay ahora, y hay que confirmarlo otra vez.
- En la API, cada límite lleva su número, `version`, que sube con cada cambio. Cambiarlo o quitarlo con uno que ya no es el último responde 409 `companies.stale_version`.

Último ticket: #828

```gherkin
@id:companies-828-1
Example: Subir el límite de una empresa
  Given soy de Soporte y el límite general de personas es 25
  When pongo a "Northwind Logistics" una excepción de 50 con un motivo
  Then puede tener hasta 50, y las demás empresas siguen en 25
  And la excepción sale en la lista

@id:companies-828-3
Example: Cambiar el general
  Given soy Administrador, y "Northwind Logistics" tiene una excepción de lugares
  When cambio el límite general de lugares
  Then vale para todas las empresas sin excepción
  And "Northwind Logistics" se queda como está

@id:companies-828-7
Example: Dos personas cambian el mismo límite a la vez
  Given dos del equipo abren la excepción de "Northwind Logistics", de 50
  And una la cambia a 80
  When la otra guarda 60
  Then no se guarda, y se le avisa de que ahora es 80
  And si lo confirma otra vez, queda en 60
```

### Los generales los cambian solo el Propietario y los Administradores

Los tres papeles gestionan las excepciones.

Último ticket: #828

```gherkin
@id:companies-828-4
Example: Soporte no cambia un general
  Given soy de Soporte
  When abro el límite general de lugares
  Then lo veo, sin nada con lo que cambiarlo
  And la API responde que no puedo si lo intento
```

### Cada cambio queda en el historial del límite, y el cliente no lo ve

- La ficha de cada límite enseña sus cambios, los últimos primero: quién del equipo, de qué cifra a cuál, el motivo y cuándo.
- Una excepción que se quita y se vuelve a crear conserva su historial.
- La empresa no ve en [su historial](history.md) que se ha cambiado un límite suyo ni por qué, y nadie le avisa.

Último ticket: #828

```gherkin
@id:companies-828-6
Example: La empresa no ve el cambio
  Given Soporte ha subido el límite de "Northwind Logistics" con un motivo
  When su propietario abre Empresa › Historial
  Then no hay ninguna entrada de ese cambio
```

### A quien pide más se le amplía o se le responde por qué no

- Una empresa pide más personas o más lugares, y una persona más empresas en propiedad: [cómo se pide](limits.md#quien-llega-a-un-límite-puede-pedir-más).
- Guardar una cifra para esa empresa o esa persona resuelve su petición, aunque sea menos de lo que pedía, y también si se hace desde Configuración.
- Cambiar el general resuelve las de quienes no tienen una excepción y consiguen así todo lo que pedían. Las demás siguen esperando.
- Quitar una excepción no responde a nadie.
- Dejarlo como está pide un motivo, y ese sí lo lee quien lo pidió. Puede volver a pedir.
- Las dos respuestas quedan en el historial de su ficha, con quién del equipo y el motivo.
- Responden los tres papeles. Si otra persona del equipo ya respondió, la API contesta 409 `companies.request_answered`.

Último ticket: #829

```gherkin
@id:companies-829-3
Example: Ampliar
  Given "Sol Bakery" está en su límite de 3 lugares y pide 10
  When el equipo lo amplía a 8
  Then deja de estar entre las que piden más
  And "Sol Bakery" puede añadir lugares hasta 8

@id:companies-829-4
Example: Dejar como está
  Given "Sol Bakery" pide 10 lugares
  When el equipo la deja como está con un motivo
  Then deja de estar entre las que piden más
  And quien intenta añadir un lugar lee el motivo y puede volver a pedir
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [staff](../../../../docs/glossary.md#staff)

## Out of scope

- Avisar de la respuesta a quien pidió más: la lee al volver a la pantalla donde la pidió.
- Los planes y sus límites: [`billing`](../billing.md).
