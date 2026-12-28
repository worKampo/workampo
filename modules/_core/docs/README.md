# Living specs

One file per domain in `modules/_core/docs/`, or one folder with a file per topic. It describes the behaviour the product has **today**, and it is updated in the same PR as the code that changes it. The why lives in the ADRs, which are not rewritten ([ADR-0092](../../../docs/adr/0092-ticket-cycle-branches-and-flow-by-size.md), [ADR-0094](../../../docs/adr/0094-product-prds-and-order.md)).

## Domains

| Spec                               | Includes                                                                                                                                  |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [`access`](access.md)              | Login, session, one-time codes, staff access ("Enter as")                                                                                 |
| [`companies`](companies/README.md) | A folder, one file per topic: the company, menu, pages, table views, structure, roles and accesses, people, invitations, history, undoing |
| [`billing`](billing.md)            | Plans, plan limits and flags, payments, grace, plan changes                                                                               |
| [`public-site`](public-site.md)    | worKampo's website and help, and each company's landing: sections, publishing, SEO, its content                                           |

Support labels (`area:platform`, `area:harness`, `area:content`, `area:backoffice`, `area:ganado`) have no spec: they only filter the board. A rule goes to the domain that owns it, never to a support label.

## Mold

Every spec has these four sections, in this order ([ADR-0092](../../../docs/adr/0092-ticket-cycle-branches-and-flow-by-size.md)):

| Section      | Content                                                                                                   |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| Purpose      | The introduction, below                                                                                   |
| Rules        | `Rule:` blocks, each with its Gherkin examples; in a long spec, under short `###` titles, a block each    |
| Terms        | Links to the entries of [`docs/glossary.md`](../../../docs/glossary.md) that it uses; no definitions here |
| Out of scope | What belongs to another domain or topic, or lives outside the specs                                       |

**The introduction** is five to ten lines in Spanish for someone who does not program: what it is and what it is for, who uses it, what to know before reading the rules, and what is left out and where it is. It names no tables, files or libraries, and tells no tickets or past decisions. It changes when what it says stops being true.

Observable behaviour only: what a user or an API client can see. No tables, endpoints or libraries.

Language: the headings of the four sections in English; the body may be in Spanish ([ADR-0036](../../../docs/adr/0036-language-and-glossary.md)), and then so are the title of a topic, which is its name in the app, and the `###` titles. `Given` / `When` / `Then` stay in English.

## Ownership rule

A rule lives in the domain that owns the data or the decision, even if the screen is on another surface. "Only an owner can delete the company" goes in `companies`. Test: "how does X work?" is answered with a single file.

## Growth by division

About 300 lines is a good size for a spec, and 500 the most: `pnpm check:repo` fails over that. A domain that outgrows it becomes a folder (`modules/_core/docs/companies/members.md`, `invitations.md`…), and a topic that does, two topics, split by what people do. Split when it hurts, not in advance.

- The folder is still one domain, and the `@id` of its examples carries the domain, not the file: moving a rule changes no test.
- Each file is a whole spec, with its four sections, named like the code folder of its topic when there is one. The folder's `README.md` is the index and has no `Rules`.
- A rule that fits in two topics goes where it is decided, not where it is seen: "who can invite" in `invitations.md`, "a unit's record has the Historial tab" in `history.md`.

## Marks

Gherkin tags ([ADR-0092](../../../docs/adr/0092-ticket-cycle-branches-and-flow-by-size.md)):

| Mark                       | Where           | Meaning                                                                                    |
| -------------------------- | --------------- | ------------------------------------------------------------------------------------------ |
| `@issue(#n)`               | On the `Rule:`  | Last issue that changed the rule. One per rule, not per example. Optional                  |
| `@id:<domain>-<issue>-<n>` | On each example | Name of an example, e.g. `@id:companies-15-1`, that a test may cite in its title. Optional |

What is under construction across the product is seen on the board, not in `master`.

Design-system components (`packages/ui`) are not a domain: their rules and examples live in [`docs/design/components.md`](../../../docs/design/components.md), numbered E1, E2… without `@id`, and their tests cite those numbers (the person, ticket 126).

## Changing a rule

The ticket that changes or clarifies a behaviour edits its spec directly, in the same branch: the rule and one or two Gherkin examples, no Cucumber. The review checks that the spec, the ticket and the code say the same ([living specs](../../../docs/procedures/living-specs.md)).

## Example (illustrative, not a real rule)

```gherkin
@issue(#99)
Rule: A shelf can hold at most ten books

  @id:library-99-1
  Example: Adding an eleventh book is rejected
    Given a shelf with ten books
    When the reader adds another book
    Then the shelf still has ten books
    And the reader sees that the shelf is full
```
