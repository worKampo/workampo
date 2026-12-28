# El enlace de una invitación

## Purpose

Lo que pasa cuando alguien recibe el enlace de una invitación y lo abre: qué ve, cómo acepta y entra en la empresa, y qué se le dice si el enlace ya no sirve.

Lo usa la persona invitada, tenga ya cuenta en worKampo o no.

Antes de leer las reglas:

- El enlace es **secreto** y personal: solo sirve a quien entra con el email invitado.
- Abrir el enlace no es aceptar. Se entra al aceptar, con los accesos que la invitación tenga en ese momento.
- Un enlace deja de servir si se usa, caduca, se cancela o se renueva.
- Los ejemplos usan casi siempre la misma empresa, [Northwind Logistics](README.md#la-empresa-de-los-ejemplos), con sus sedes.

Lo que hace quien invita está en [invitaciones](invitations.md), y cómo se inicia sesión, en [acceso](../access.md).

## Rules

### Es secreto

```gherkin
@issue(#411)
Rule: El enlace de invitación es secreto y no dice de qué empresa es
# `/invite/<token>`. Solo lo dan crear, ver y renovar; nunca la lista, el historial, un error ni un log.

  @id:companies-411-29
  Example: El enlace no aparece fuera de la invitación
    Given hay invitaciones pendientes
    When miro Equipo, el historial o un error
    Then en ninguno está el enlace ni su token

  @id:companies-411-30
  Example: El enlace no dice el nombre ni la dirección de la empresa
    When invito a alguien
    Then su enlace no lleva el nombre ni la dirección de la empresa

@issue(#412)
Rule: El enlace no sale de la página de la invitación, y aceptar queda en el historial
# La API recibe el enlace en el cuerpo de la petición, no en la dirección. Tampoco al entrar con Google: el enlace se queda en la pestaña y la página lo recupera a la vuelta, también si Google da un error y se prueba otra vez. La entrada «Aceptó la invitación» es de Equipo, con el rol y la unidad, y no se deshace.

  @id:companies-412-8
  Example: Ni otras webs, ni cachés, ni buscadores
    Given abro un enlace de invitación
    Then la respuesta lleva "Referrer-Policy: no-referrer", "Cache-Control: no-store" y "X-Robots-Tag: noindex"
    And al aceptar queda en Empresa › Historial

  @id:companies-412-15
  Example: Un error no lleva el enlace
    Given se produce un error al abrir o aceptar una invitación
    Then lo que llega al control de errores no contiene el enlace
```

### Aceptar

```gherkin
@issue(#412)
Rule: Solo entra quien acepta con el email invitado y tiene nombre, con los accesos de la invitación
# `/invite/<token>`, sin sesión: «Aceptar y continuar», el código y dentro. Quien viene del código entra sin pulsar otra vez, solo si pulsó en esa misma pestaña. Con sesión: «Aceptar invitación». Nunca pasa por el selector de empresas.
# «Un último paso» pide el nombre a quien no lo tiene, sea su cuenta nueva o no. Hasta que lo da, la invitación sigue pendiente.
# Al entrar, el aviso «Ya estás en Northwind Logistics como Miembro en Almacén Norte.»; con varios accesos, solo la empresa. La invitación queda usada y su enlace se borra. Aceptar otra vez termina lo que faltara y no duplica nada.
# Con varios accesos vale mientras le quede una unidad activa, y se entra con los de esas.

  @id:companies-412-1
  Example: Sin cuenta
    Given "ana@northwind.example" no tiene cuenta y tiene un enlace válido
    When lo abre, elige "Aceptar y continuar", escribe el código y da su nombre en "Un último paso"
    Then entra directamente en "Northwind Logistics", con un aviso, y tiene los accesos de la invitación

  @id:companies-412-2
  Example: Con cuenta y sin sesión
    Given "ana@northwind.example" ya tiene cuenta con su nombre y no tiene sesión
    When elige "Aceptar y continuar" y escribe el código
    Then entra directamente en "Northwind Logistics", sin pasar por el selector de empresas

  @id:companies-412-3
  Example: Con sesión
    Given tengo sesión como "ana@northwind.example"
    When abro su enlace y elijo "Aceptar invitación"
    Then entro en "Northwind Logistics" y se añade a mis empresas

  @id:companies-412-17
  Example: Con cuenta, pero sin nombre
    Given "ana@northwind.example" ya tiene cuenta, pero sin nombre
    When acepta la invitación
    Then pasa por "Un último paso" antes de entrar

  @id:companies-412-11
  Example: «Un último paso» a medias
    Given "ana@northwind.example" entra con el código y cierra la página en "Un último paso"
    When abre el enlace otra vez
    Then vuelve a "Un último paso" y la invitación sigue pendiente en Equipo

  @id:companies-412-14
  Example: Abrir el enlace no acepta
    Given tengo sesión como "ana@northwind.example" y un enlace válido para ese email
    When solo abro el enlace
    Then la invitación sigue pendiente en Equipo hasta que pulso "Aceptar invitación"

  @id:companies-412-4
  Example: Con la sesión de otro email
    Given tengo sesión como "ana.garcia@example.com"
    When abro un enlace para "ana@northwind.example"
    Then veo "Esta invitación es para otro email" y no se crea ninguna membresía
    And "Entrar con ana@northwind.example" cierra mi sesión y abre la entrada con ese email escrito y la vuelta a la invitación
    And "Seguir como ana.garcia@example.com" me lleva a mis empresas y no toca la invitación

  @id:companies-412-13
  Example: Quien invitó ya no está
    Given "Marc" invitó a "ana@northwind.example" y después lo quitaron de la empresa, o ya no tiene un rol con el que invitar
    When "ana@northwind.example" abre el enlace y acepta
    Then entra en "Northwind Logistics" con los accesos de la invitación
    And si Marc ya no está en la empresa, la página no lo nombra: dice la empresa
```

### Cuando ya no sirve

```gherkin
@issue(#412)
Rule: Un enlace que no sirve dice qué ha pasado, y no enseña más de lo necesario
# Caduca, con sesión o sin ella y también en «Un último paso»: «La invitación caduca el 14 dic 2026» o, los dos últimos días, la insignia «Caduca mañana, 9 dic»; si queda menos de un día, con la hora: «Caduca hoy, 9 dic, 18:00». El año sale si no es el actual.
# Usado, cancelado, renovado o sin ninguna unidad activa: «Esta invitación ya no es válida», sin nombrar la empresa. Incompleto, inventado o de una empresa suspendida o borrada: «Este enlace no funciona». Se comprueba al abrir y otra vez al aceptar.
# De quien invitó sale el nombre, nunca su email.

  @id:companies-412-5
  Example: Ya soy de la empresa
    Given ya soy miembro de "Northwind Logistics"
    When abro un enlace suyo para mi email, valga o no
    Then veo "Ya estás en Northwind Logistics" y mis accesos no cambian

  @id:companies-412-6
  Example: Caducado, cancelado o usado
    Given un enlace caducado, cancelado o ya usado
    When lo abro
    Then veo "Esta invitación ha caducado" o "Esta invitación ya no es válida", y no entro en la empresa

  @id:companies-412-12
  Example: Caducada, con el nombre de quien invitó
    Given la invitación de "ana@northwind.example" ha caducado
    When abre el enlace
    Then ve "Esta invitación ha caducado", el nombre de quien la invitó y ningún email suyo

  @id:companies-412-9
  Example: El enlace anterior a una renovación
    Given la invitación de "ana@northwind.example" se renovó
    When abre el enlace anterior
    Then ve "Esta invitación ya no es válida" y no entra en la empresa

  @id:companies-412-10
  Example: Su unidad se ha desactivado
    Given la unidad "Almacén Norte", la única de la invitación, se ha desactivado
    When "ana@northwind.example" abre el enlace o acepta
    Then ve "Esta invitación ya no es válida" y no se crea ninguna membresía

  @id:companies-412-16
  Example: Ya aceptada y sin sesión
    Given "ana@northwind.example" ya aceptó su invitación y no tiene sesión
    When abre otra vez el enlace
    Then ve "Esta invitación ya no es válida" y "Si ya la aceptaste, entra en worKampo." con "Entrar en worKampo"

  @id:companies-412-7
  Example: Incompleto o inventado
    Given un enlace incompleto o inventado
    When lo abro
    Then veo "Este enlace no funciona" y la página no nombra ninguna empresa
```

## Terms

- [company](../../../../docs/glossary.md#company)
- [user](../../../../docs/glossary.md#user)
- [member](../../../../docs/glossary.md#member)
- [role](../../../../docs/glossary.md#role)
- [assignment](../../../../docs/glossary.md#assignment)
- [unit](../../../../docs/glossary.md#unit)

## Out of scope

- Crear, renovar y cancelar una invitación: [invitations.md](invitations.md).
- El código por email y la entrada con Google: [`access`](../access.md).
