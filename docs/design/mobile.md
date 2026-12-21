# Mobile app

The design guide of the native phone app (PRD #389, Post-MVP). It holds only what is **specific to the phone**. What web and phone share is written once, in [patterns](patterns.md), [components](components.md) and [content](content.md), and this guide links to it instead of copying it ([what they share](patterns.md#what-web-and-phone-share)). The mockups are in the prototype (outside the repo). The person, 2026-12-20: «es importante que todas estas decisiones queden bien claras y anotadas de forma que si un nuevo agente entra a hacer un cambio o agregar algo tenga claro como se debe hacer todo»; «aplica tanto a web como a movil».

## Principles

- **A native app of its own**, not the phone variant of the web, and a single size (the phone). As faithful to the web as possible: the same tokens, colours with a meaning, icons, avatars, texts (in «tú») and the same structure of a record ([patterns](patterns.md), [content](content.md)).
- **Field work**: targets of 48 px or more and 15 px text (the native app; the web on touch keeps its 44 px and 16 px fields, [responsive](patterns.md#responsive)), the main action within the thumb's reach, sheets from the bottom instead of drawers and dialogs, notices at the bottom, a numeric keyboard where a number is typed.
- **Theme**: follows the phone, light by default; dark is a very dark grey, not black ([dark mode](patterns.md#dark-mode)).
- **Offline is the normal case**, not an error ([sync](#sync-and-offline)).

## Sheets

The colours of each layer are those of the [layers rule](patterns.md#drawers-vs-dialogs), written once there; the phone only changes how they arrive: from the bottom, with the top corners, the grip and the scrim saying it is on top. The «Más» menu, a record, a list, a form, options and filters are work panels; a confirmation or a short choice is a highlighted sheet.

## Bottom bar

A hybrid bar: **Home**, the **main object of the module** (Animals in Ganado), **Events**, **Search** and **More**.

- **More** opens a sheet with the same tree as the web's sidebar, grouped by module ([modules](patterns.md#navigation)): who I am and the company on top, a search in the menu, recent items, a group per module, Company, The phone, sign out. What exists only on the web carries an icon and opens in the web.
- **Changing module** changes a single button of the bar, the module's main object. It is chosen in the company's sheet («Módulo en la barra», only with more than one module) or with «Usar en la barra» in «Más»; it is remembered per company, and the header shows the module under the company's name.

## Company selector

At the top: to change company and to see where one is working. Each company says how fresh its data is on the phone.

## Sync and offline

A sync chip takes the tone of its state ([status tones](components.md#status-badge)): blue to send, green up to date, amber not synced, red conflict. It opens the sync sheet with the queue and the conflicts. A pending local state shows in the [history](components.md#history) as «Por enviar».

## Lists

The [table is the protagonist](patterns.md#lists): under the search goes the list, as cards.

- A quick search by number, tag, chip, name or code, or with the camera.
- «Opciones» holds the view, the category and the filters, with the button «Ver n animales»; the chosen view shows as an active chip.
- In Animals and Events, a chip next to the title opens the tree of places in a sheet (the structure selector).

## Record

Two tabs, as on the web: «General» and «Historia (n)», the second with the [history](components.md#history). [No section titles](patterns.md#page-head) where the content already speaks.

## When a rule is missing

If something is not here, look first in [patterns](patterns.md) and [components](components.md): the phone follows the web. A new rule of both platforms goes there; one only of the phone goes here.
