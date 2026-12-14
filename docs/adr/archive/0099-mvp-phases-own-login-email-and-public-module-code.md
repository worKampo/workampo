---
status: superseded by ADR-0100
date: 2026-12-14
related: [14, 27, 43, 63, 65, 71, 94, 97]
---

# ADR-0099: The MVP in two phases, our own login before the pilot, email with Brevo and public business-module code

## Context

Decided by the person in a debate with the product session (2026-12-14, PRD 380). The roadmap until then said the MVP was "what the first customers need to try the tool" and put WorkOS Production before the first real users ([ADR-0071](0071-identity-providers.md)). Three things changed:

- Without a business module the platform alone (company, structure, users) lets nobody do anything. The person: "a real MVP with at least one business module" and "Ganado before production; without it there is only company, structure and users, and nobody does anything with that".
- WorkOS processes every sign-in in the US. The person: "WorkOS only survives testing up to staging; data in the US is a lot already; it is time to build our own login and so to get a domain and the bare minimum".
- The first business module, Ganado, is code of a vertical product. The person: its code "stays public".

## Decision

1. **Stages of the product.**

   | Stage | What it is |
   |---|---|
   | **MVP** (phase 1, the platform) | Company, structure, users, backoffice, web and legal, with our own login |
   | **MVP phase 2** | The first business module, Ganado: a base PRD and then subordinate PRDs |
   | **Pilot** | The first real customer, not charged, after both phases |
   | **Launch** | Customers who pay |

   - Both phases live in the `MVP` milestone, and Ganado goes before "Salida a producción" in the PRD chain ([ADR-0094](../0094-product-prds-and-order.md)). Whatever is not in the MVP stays in `Post-MVP`.
   - Ganado starts with a broad debate with the person, goes on with the slicing into PRDs by topic and then each PRD is cut into tickets. The person: "we must have a spike, a moment of broad debate for Ganado, slice it into PRDs by topic, then each PRD into tickets" and "maybe one base and then others subordinate".

2. **Our own login before the pilot.**
   - WorkOS stays only in local and staging, until our own login replaces it: no real user goes through WorkOS, and the production move to WorkOS Production (issue 119) is cancelled.
   - Our own login is the one [ADR-0071](0071-identity-providers.md) designed (email code and Google, behind the same identity interface), and it stops being Post-MVP: it is a PRD of the MVP, before Ganado.
   - Signing in with Google in production needs our own OAuth client, which asks for the own domain (point 4).

3. **Email.**
   - **Option 1: Brevo**, a company in the EU, free plan. The Brevo row of [ADR-0063](0063-eu-data-residency.md) is in force again, and so is Brevo in the "Email by stages" table of [ADR-0014](../0014-buying-a-domain-is-a-config-change.md).
   - **Option 2: Cloudflare Email Service**, with paid Workers.
   - **Resend is discarded**, like WorkOS: we do not add another data processor in the US. The person: "do not try Resend, it is like WorkOS".
   - Both options sit behind one sending seam with one adapter per provider, so changing provider changes the adapter.

4. **The domain and what is paid arrive with the pilot, not before.** The MVP, both phases included, stays at 0 € on `workers.dev` ([ADR-0065](../0065-zero-spend-and-free-tier-limits.md)). The domain is bought when the pilot starts, as [ADR-0014](../0014-buying-a-domain-is-a-config-change.md) says ("before having real customers"); what to turn on and when is still to be written in `docs/platform.md`, by issue 472.

5. **The code of the business modules stays in this public repo.**
   - The code of a vertical product, Ganado included, is not on the "No entra" list any more, and it does not activate the trigger to go private of [ADR-0043](0043-public-repo.md).
   - What stays out is the business strategy (prices, customers, competition, metrics), which lives in the private business repo.
   - The rest of ADR-0043 stands: the trigger to go private on the first paying customer is not changed by this decision.

## Consequences

- PRD "Login propio" (PRD 474) and PRD "Ganado" (PRD 475) are in the MVP before "Salida a producción" (PRD 383), which no longer holds WorkOS Production. `docs/product/vision.md` mirrors the order.
- [ADR-0071](0071-identity-providers.md), [ADR-0063](0063-eu-data-residency.md) and [ADR-0043](0043-public-repo.md) stay `accepted` and say the points this ADR replaces in a dated Update; their index rows say "partly replaced by ADR-0099".
- ADR-0071 says "WorkOS for the MVP" and puts our own login after the MVP; ADR-0063 lists WorkOS and Brevo among the subprocessors. Until the topic "Identity and data residency" is consolidated (see "Consolidating" in the [index](../README.md)), this ADR wins where they differ.
- The pilot is the first moment with real users: the privacy policy ([ADR-0027](../0027-legal-and-data-protection.md)) lists the subprocessors in force then (Cloudflare, Brevo and Sentry; Stripe only when customers pay), not WorkOS.
