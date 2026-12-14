---
status: accepted
date: 2026-12-14
related: [27, 43, 45, 64, 81, 92, 93, 97, 99]
---

# ADR-0101: Public repo

## Context

Consolidation of [ADR-0043](archive/0043-public-repo.md) with its three Updates and point 5 of [ADR-0099](archive/0099-mvp-phases-own-login-email-and-public-module-code.md), done in [ticket 476](https://github.com/worKampo/workampo/issues/476), by the rule of [ADR index](README.md) ("Consolidating", ticket 399). It is not in a topic of the batch of [ticket 400](https://github.com/worKampo/workampo/issues/400), but it met the rule (3 Updates and partly replaced by another ADR). They are in the [archive](archive/README.md): read this one, not them.

Why a public repo (verified on 2026-11-10 in the GitHub documentation):

| Feature | Private, free | Public, free | Private with Pro or Team ($4/user/month) |
|---|---|---|---|
| Branch protection / rulesets | ❌ | ✅ | ✅ |
| Secrets per Environment | ❌ | ✅ | ✅ |
| Required reviewers in Environments | ❌ | ✅ | ❌ (Enterprise only) |
| Actions minutes | ~2,000/month | no cost on standard runners | ~3,000/month |

Only the public repo allows, at no cost, that agents cannot merge or deploy to production without the person ([ADR-0093](0093-agents-and-harness.md)).

## Decision

The repo is **public**, in the free `worKampo` organization, named `worKampo/workampo` (decided 2026-11-13).

- **The name does not protect** (2026-11-14): a public repo is found just the same by search and index, whatever it is called. `workampo` is kept in the email, GitHub and Cloudflare. The Cloudflare subdomain and the email do not reveal code, and browser JavaScript is public on any website.
- **The code of the business modules stays in this public repo** (the person, 2026-12-14, debate with the product session, PRD 380; Ganado the first, [ADR-0097](0097-modules-code-and-seams.md)): sector rules, calculations and partner integrations are code like the rest and enter. What stays out is the business strategy (prices, customers, competition, metrics), which lives in the private business repo.
- **While the repo is public, the following does not enter** code, `docs/`, issues, PRs or commit messages:

| Does not enter | Where it goes |
|---|---|
| Secrets, tokens, keys, `.dev.vars` | Cloudflare secrets and Environment secrets ([ADR-0093](0093-agents-and-harness.md)) |
| Personal data of customers or users, real emails, names of people | Sentry and the database; people, by role ([ADR-0045](0045-project-profile.md)) |
| Business strategy: unpublished prices, margins, real or potential customers, business metrics, commercial agreements, unannounced product plans | Private repo `worKampo/business` (free: it deploys nothing, needs no rulesets) |
| Unpatched vulnerabilities and exploitable details of security incidents | *Private vulnerability reporting* and private *security advisories*; after the fix, a public summary if it adds value |
| Exact anti-abuse thresholds (request limits, Turnstile) | Environment variables, not constants in code |
| Source maps published with the web | Uploaded only to Sentry |

  - Identifiers that give no access (Cloudflare Account ID, names of Workers and bindings) may be present ([ADR-0045](0045-project-profile.md)).
  - Security never depends on the code being secret: it is covered by the security reviewer, the isolation tests and secrets kept out of the repo.
  - **Allowed emails** (the person, 2026-11-24, ticket 148): the project's own *noreply* (no other GitHub account's) and the test domains `*.test`, `*.example`, `example.com` and `example.org`. The "No entra" list and this one list of emails live in `AGENTS.md` and [review](../process/review.md#no-entra).
  - **No versioned file names an absolute machine path or a local folder name** (the person, 2026-12-04, ticket 262): the paths are logical folder names ([ADR-0093](0093-agents-and-harness.md)), and `pnpm check` fails on one.
- **Measures**:
  - No `LICENSE`, with a notice in `README.md`: "© worKampo. All rights reserved. The source is visible but not licensed for any use." Without a `LICENSE` file the code is visible but all rights are reserved (it is not open source); opening it (FSL, MIT…) would be a separate decision.
  - Source maps: the build generates them, they are uploaded to Sentry and deleted before deployment (when `SENTRY_AUTH_TOKEN` is missing the deploy goes on without uploading them and logs it, so deobfuscation is not available for that release). CI fails if the deployment contains `.map` files.
  - GitHub secret scanning and push protection, plus gitleaks in pre-commit.
  - CI fails if the diff contains emails that are not from the test domains above (`*.test`, `*.example`, `example.com`, `example.org`) nor the project's *noreply*.
- **Issues and PRs are public too**: never personal data of customers or users (GDPR, [ADR-0027](0027-legal-and-data-protection.md)). Bugs link to Sentry instead of copying data. Design documents (`docs/`) are public; they contain nothing sensitive.
- **Vulnerabilities** are reported through GitHub *private vulnerability reporting*, never in a public issue (`security.txt` says so).
- **Agent alarms**:
  - The "No entra" list lives in `AGENTS.md` and in [review](../process/review.md#no-entra). Before writing to the repo, an issue, a PR or a commit, the agent checks it.
  - If something it is asked to include is on the list, it is a **mandatory stop** (stop 2 of [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md): what is published in a public repo cannot be withdrawn). It stops, says what it is and proposes where it goes.
  - A finding from the list is a failure the orchestrator resolves before moment 2. CI blocks what it detects by itself (secrets, emails, `.map` files). The list is reviewed in L by the security reviewer, in M by the spec reviewer and in S by CodeRabbit and the orchestrator.
- **Trigger to go private: the first paying customer** (the person, 2026-12-14: "public repo while it can be, so I suppose at the first paying customer"). Code of a business module does not activate it, and no warning is given at moment 1 for it. It is decided with an ADR between:
  - **Everything private with GitHub Team** (about $4 per user per month): keeps the rulesets. The required reviewer in private Environments is Enterprise only, so production approval becomes a manual workflow that only the person can launch. Check the plans in the GitHub documentation when deciding.
  - **Split**: the base stays public and the code of the business modules goes in a private repo that consumes it.

## Consequences

- Repo `worKampo/workampo`. Locally it lives in a folder next to the design prototype (canvas viewer, outside the repo, logical name `prototype`).
- GitHub secret scanning and push protection are enabled, plus gitleaks in pre-commit.
- A business module (Ganado the first) needs no ADR to enter the repo, and the "No entra" list has no row for vertical code.
- Going private is a decision of the first paying customer, not of the pilot, which comes first and brings the domain ([ADR-0100](0100-identity-and-data-residency.md)).
