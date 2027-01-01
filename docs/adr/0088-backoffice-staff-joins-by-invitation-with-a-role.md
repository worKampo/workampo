---
status: accepted
date: 2026-12-08
related: [7, 8, 48, 50, 53, 54, 71, 72]
---

# ADR-0088: The backoffice staff joins by invitation, with a role

## Context

[ADR-0054](0054-roles-and-permissions.md) (§Staff) kept the platform team in its own table of `DB_GLOBAL`, `staff_members`, with a single role, `admin`: `support` was to be added when the first support person joined, and the person added and removed staff with a script, with no screen. The person reviewed the backoffice in the `prototype` (`screens/bo/BoStaff`, `screens/bo/BoLogin`) on 2026-12-08 and decided that, for the MVP, staff are managed from a page of the backoffice itself and join by invitation, with two roles. That replaces a point of ADR-0054, not a detail of it, so it is a new decision (the rule of [the ADR index](README.md)). The ticket that builds the page and the acceptance is in PRD #14; this ADR only decides.

## Decision

Decided by the person on 2026-12-08. It replaces the Staff point of ADR-0054 (the single role and the script for additions and removals); everything else in ADR-0054, [ADR-0048](0048-separate-backoffice-worker-and-account-limits.md) and [ADR-0050](0050-enter-as-staff-impersonation.md) stays.

1. **Two staff roles**, in `staff_members` of `DB_GLOBAL`, separate from company roles:
   - **Administrator** (`admin`): the whole backoffice, staff management included.
   - **Support** (`support`): companies, users, the system health and the support actions of ADR-0050 ("Enter as"); never the staff page.
2. **Joining is by invitation.** An Administrator gives an email, a role and a reason. The invitation lives in **its own table of `DB_GLOBAL`**, apart from the company invitations of [ADR-0072](0072-organization-units-and-scoped-roles.md). Its token is single-use, expires after 48 hours and is valid only for that email.
3. **The link belongs to the backoffice host** (ADR-0048): `…/invite/<token>` opens the backoffice login, never the app's. A company token is worth nothing in the backoffice and a staff token is worth nothing in the app.
4. **Accepting is signing in**: the invited person enters with that email and its one-time code (WorkOS, [ADR-0071](archive/0071-identity-providers.md)), and the backoffice session of [ADR-0008](0008-own-session-in-d1-host-only-cookie.md) is created. With any other email the invitation is not accepted, and the screen says which email it is for.
5. **No email of its own in the MVP**: the invitation ends in a link that the Administrator copies and passes on through a channel they trust. It can be **renewed** (the previous link stops working at once) or **cancelled**.
6. **Changing a role and removing someone take effect at once.** Removing closes all that person's sessions, the backoffice ones and any open "Enter as" session ([ADR-0050](0050-enter-as-staff-impersonation.md)), which is revoked in the same step; a role change applies on the next request, because the role is read from `staff_members` and not carried in the session (the reason ADR-0054 gives for not trusting a role in the token).
7. **Controls**:
   - nobody changes their own role or removes themselves;
   - the last Administrator cannot be removed or demoted;
   - every action (invite, renew, cancel, change role, remove) asks for a **reason** and is recorded in the staff history, in `audit_events` with the staff person as `actor_id` ([ADR-0053](archive/0053-code-conventions.md)).
8. **The first Administrator** is created by a script, once, when an environment is first set up. It is the only addition without an invitation; every later one goes through the page. The controls of point 7 keep the page from leaving the staff without an Administrator, so the script is also the way back only if that happens by a manual edit of the database: the person with access to the environment runs it, never the backoffice.
9. **Cloudflare Access** in front of the backoffice stays to be assessed in PRD #14, as ADR-0048 says; this decision does not depend on it.

## Updates

- 2027-01-01 (the person, ticket 335): points 1, 7 and 8 change. The table is `core_staff`. **Three staff roles**, each one with everything the next can do:
  - **Owner** (`owner`): only one per environment. It alone adds, changes and removes Administrators. Nobody removes, demotes or blocks it from the backoffice.
  - **Administrator** (`admin`): the whole backoffice. Of the staff, it manages only Support.
  - **Support** (`support`): companies, accounts, the system health and the support actions; never the staff page.

  The script of point 8 creates the Owner, not the first Administrator. The rule about the last Administrator of point 7 goes away: the Owner is always there.

## Consequences

- Good: giving someone access is one action of an Administrator, with no script and no deploy, and every change leaves a reason and an author.
- Good: the invitation can only be used on the backoffice host and by its email, so a leaked company link or a link sent to the wrong person gives no access.
- Bad: with no email of its own, the Administrator carries the link; if it is lost, they renew it.
- Bad: a script still exists for the first Administrator; it is also the recovery path if the last one is removed by a manual edit of the database (point 8).
- Neutral: the page, the table, the token's storage and the screens' states are the work of the feature ticket of PRD #14; the living specs of the backoffice are written there.
