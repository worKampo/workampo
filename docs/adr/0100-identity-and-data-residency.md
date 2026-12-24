---
status: accepted
date: 2026-12-14
related: [8, 14, 27, 29, 38, 51, 62, 63, 65, 71, 94, 97, 98, 99]
---

# ADR-0100: Identity and data residency

## Context

Consolidation of the ninth topic of the batch in [ticket 400](https://github.com/worKampo/workampo/issues/400), done in [ticket 476](https://github.com/worKampo/workampo/issues/476), by the rule of [ADR index](README.md) ("Consolidating", ticket 399). It holds everything still in force of [ADR-0063](archive/0063-eu-data-residency.md), [ADR-0071](archive/0071-identity-providers.md) and points 2 to 4 of [ADR-0099](archive/0099-mvp-phases-own-login-email-and-public-module-code.md), with their Updates applied. They are in the [archive](archive/README.md): read this one, not them. The other points of ADR-0099 went to [ADR-0094](0094-product-prds-and-order.md) (the stages of the product) and [ADR-0101](0101-public-repo.md) (public business-module code).

Where the facts come from:

- **Residency.** Several options of the platform are chosen when the resource or the account is created and cannot be changed afterwards, so the choice was made before the first resource (2026-11-14).
- **Identity.** The person first asked for strict EU data residency (2026-11-21). Two spikes checked the providers. **WorkOS** ([ADR-0008](0008-own-session-in-d1-host-only-cookie.md)) has no EU region: it processes every sign-in in the US under standard contractual clauses (issue 23). **No managed identity provider** meets "EU only", "free" and "branded sign-in emails in Spanish and English" at once (issue 65: Clerk, Kinde, Zitadel, Ory, Logto, Hanko); our own login on D1 meets them, at 6 to 9 days of work, and needs an email service and a domain.
- **The change of 2026-12-14** (the person, debate with the product session, PRD 380). The MVP had been reached with WorkOS and our own login left for later. Then the person: "WorkOS only survives testing up to staging; data in the US is a lot already; it is time to build our own login and so to get a domain and the bare minimum". This ADR is the result: our own login before the pilot.

## Decision

### 1. Data lives in the EU

Everything that stores data lives in the EU from day one, on staging and production alike.

| Service | What it stores | Decision |
|---|---|---|
| D1 | Users, companies, business data | `wrangler d1 create --jurisdiction eu`: runs and stores only in the EU. Cannot be changed after creation |
| R2 ([ADR-0062](0062-files.md)) | Files | `wrangler r2 bucket create --jurisdiction eu` |
| KV | The public HTML of the landings | `landings-*` are created with `--jurisdiction eu` (verified against the Cloudflare docs, 2026-11-17: KV supports an EU jurisdiction for durable storage; the cache can be anywhere). Never personal data |
| Sentry | Errors and traces | Organization in the EU region (Frankfurt), same price on all plans; chosen at creation and not changed. Some account metadata may remain in the US |
| PostHog (if chosen, [ADR-0038](0038-product-analytics.md)) | Events without personal data | Its EU cloud (verify at sign-up) |
| Brevo | Recipients' emails | European company ([point 5](#5-email)) |
| Stripe | Payment data (never passes through us, [ADR-0051](0051-stripe-checkout-and-customer-portal.md)) | Its European subsidiary; a subprocessor only when customers pay |
| WorkOS | Email, and what Google shares | **Not for real users**: only local and staging ([point 3](#3-workos-only-in-local-and-staging)) |

- **What cannot be limited to the EU on the free plan**, with its rule:
  - **KV** durable storage is in the EU, but the cache is worldwide: never personal data.
  - **Workers and Workflows** process in the data center closest to the user (limiting it to the EU is an Enterprise plan feature): Workflow parameters carry only ids, never personal data.
  - **Logs and Sentry**: no personal data in events (ids, not emails), with Sentry data scrubbing enabled.
- **Privacy policy** ([ADR-0027](0027-legal-and-data-protection.md)): the list of subprocessors, with their location and the safeguards for international transfers. The pilot is the first moment with real users: the list in force then is Cloudflare, Brevo and Sentry (Stripe only when customers pay, PostHog only if chosen), not WorkOS.
- **Who checks it**: the provisioning script always creates D1 and R2 with `--jurisdiction eu` and fails without it; the security review ([ADR-0093](0093-agents-and-harness.md)) checks that nothing personal goes to KV, to Workflow parameters or to logs.
- D1 jurisdiction and the Sentry region cannot be changed after creation.

### 2. Identity behind an interface, every provider a plug-in

- The identity interface (`modules/_core/src/server/use-cases/access/identity/`, [ADR-0098](0098-code-conventions-and-api.md)) defines: start a sign-in, complete it, and return a **verified identity** (provider, subject, email, email verified, and the name only if the provider has it). WorkOS is one implementation; our own login (point 4) is another.
- The session ([ADR-0008](0008-own-session-in-d1-host-only-cookie.md)), users, companies and roles stay outside every provider. **Our user id is the account's key.** A table of identities maps each provider and subject to one user, unique per pair; one user can have several identities.
- **Linking** (`modules/_core/src/domain/access/sign-in/linking/linking.ts`): on sign-in, a known provider and subject opens its user. An identity without a verified email is refused, so a user stores only a verified email. A matching email **never links on its own**, because an address can be handed to someone else: an unknown pair whose verified email matches an existing user is linked only after the person proves they hold that account, by signing in with an identity already linked to it, or, when no linked provider is available any more (a provider retired), with a one-time code sent to the stored email, as an account recovery. Until then they cannot use that account, and no second account is created with the same email. That is how an account survives a change of provider, even when the new provider returns another subject.
- **Sync on sign-in, no webhook needed**: every sign-in returns the current identity, and we update our user then. What we do flows outward: deleting an account calls each provider's API through its adapter. A provider that sends useful events receives them in its own adapter (its route, signature check, event registry as [ADR-0098](0098-code-conventions-and-api.md) sets), which calls the same internal functions our own login calls directly. The interface knows nothing of webhooks.
- **One function picks the provider**, `chooseProvider` (`modules/_core/src/domain/_shared/choose-provider/choose-provider.ts`), configured per environment. Its rules, in order: a company the person is entering that demands a provider uses it; else an existing user keeps a provider they already have; else a per-country rule for a new person (from `request.cf.country`); else the environment's default. If a company demands a provider the person has no identity with, they link one as the Linking rule says; until then, access to that company is refused. Sign-in asks for the email first (identifier-first) to know whether the person exists.
- No code outside the identity folder imports a provider; dependency-cruiser enforces it. One contract test suite runs against every implementation, the fakes included ([ADR-0029](0029-testing-strategy.md)).
- **The sign-in screens are ours** (the person, 2026-11-22, PRD 10): a provider only verifies who the person is, through its API. No provider's hosted page is used.
- ADR-0008 stands: a provider only verifies who the person is.

### 3. WorkOS only in local and staging

- WorkOS serves local development and the staging environment, until our own login replaces it. No real user goes through WorkOS, and the move to WorkOS Production (issue 119) is cancelled.
- Until then production uses the WorkOS **Staging** environment, the same as `stg` (its client id, its test secret key, the Google demo credentials and the `workos.dev` sender), so the whole cycle keeps running, release and observation window included, at no cost ([ADR-0065](0065-zero-spend-and-free-tier-limits.md)) (the person, 2026-11-22, issue 118).
- **What WorkOS receives** (people testing only): with the email code or link, the email (it sends the sign-in message to that address). With Google, whatever Google shares with WorkOS: the email and, through the `profile` scope, the name and picture. We keep only the email from the identity and ask for the name and everything else in our app; we never send them to WorkOS. WorkOS also sees the IP and browser of each sign-in, for its own security. Deleting an account deletes the identity at WorkOS through the adapter.
- The privacy policy does not list WorkOS, since no real user is processed by it; no transfer assessment is needed for it.

### 4. Our own login before the pilot

- Our own login is a PRD of the MVP (PRD 474), before the first business module and before the pilot: sign-in with an email code and with Google, behind the same identity interface of point 2.
- **The EU-only way in is the email code**, on an EU email service. **Google is an exception to "EU only"**: signing in with Google shares data with Google, under Google's own terms, for whoever chooses it.
- Signing in with Google in production needs our own OAuth client, which asks for the own domain (point 6).
- Moving a user from WorkOS to our own login, or adding a provider for a customer or a country, is a new implementation and a rule in `chooseProvider`, not a rewrite: a new identity links to an existing user once the person proves they hold the account. The choice of provider per company and country is a Post-MVP issue (issue 69).

### 5. Email

- **Option 1: Brevo**, a company in the EU, free plan. It is the provider of the "Email by stages" table of [ADR-0014](0014-buying-a-domain-is-a-config-change.md).
- **Option 2: Cloudflare Email Service**, with paid Workers.
- **Resend is discarded**, like WorkOS: we do not add another data processor in the US. The person: "do not try Resend, it is like WorkOS".
- Both options sit behind one sending seam with one adapter per provider, so changing provider changes the adapter.

### 6. The domain and what is paid arrive with the pilot, not before

The MVP, both phases included, stays at 0 € on `workers.dev` ([ADR-0065](0065-zero-spend-and-free-tier-limits.md)). The domain is bought when the pilot starts, as [ADR-0014](0014-buying-a-domain-is-a-config-change.md) says ("before having real customers"); what to turn on and when is still to be written in `docs/platform.md`, by issue 472 (paid-services sequence).

## Updates

- 2026-12-22 (the person, note 620: «Llamarlos fase 3»): **our own login comes after Ganado**. Point 4 put it "before the first business module and before the pilot"; the first half is replaced by the three phases of [ADR-0094](0094-product-prds-and-order.md): Ganado is phase 2 and our own login (PRD 474) is phase 3, still before the pilot. The rest of point 4 stands. In point 6, "both phases" of the MVP are now the three.

## Consequences

- PRD 474 ("Login propio") and PRD 475 ("Ganado") are in the MVP before "Salida a producción" (PRD 383), which no longer holds WorkOS Production ([ADR-0094](0094-product-prds-and-order.md)). `docs/product/vision.md` mirrors the order.
- Before the pilot, no sign-in of a real user goes through a provider that processes data outside the EU, except the Google choice of point 4.
- The privacy policy at the pilot lists Cloudflare, Brevo and Sentry (point 1).
- A pending check remains with PostHog, if it is chosen: its EU cloud is verified at sign-up.
