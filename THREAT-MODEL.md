# Threat model: UABC.app
<!-- threat-model-format: 1 -->

> Draft for owner review. Entries marked `(assumed)` describe product intent inferred from the code, not an owner-approved policy.

## System

UABC.app is a student community and schedule planner served by a Cloudflare Worker on `uabc.app` and `www.uabc.app`. The Worker uses D1 for accounts, sessions, posts, messages, marketplace items and schedules; R2 stores uploaded media. A separate optimizer Worker and container calculate schedule options, with a Worker fallback. The local Next.js server and Python scripts support development and data extraction. Scripts, tests and sample data do not ship as public request handlers. The public availability of the production Worker follows `web/cloudflare.config.ts`; any additional Cloudflare WAF or access rules are unknown `(assumed)`.

## Principals

- P1 Visitor: unauthenticated Internet user. Controls registration, login and OTP requests, URL paths, query strings and headers. Trusted for: nothing.
- P2 Member: authenticated account. Controls profile fields, posts, comments, reviews, messages, attachments, marketplace listings and schedule requests. Trusted for: that account's own data only.
- P3 Other member: authenticated account receiving or viewing another member's content. Controls its own interactions, not another member's private messages or schedules.
- P4 Administrator: account with `users.role = 'admin'`. Controls support ticket status. Trusted for: support administration only.
- P5 Operator: controls Cloudflare deployment, bindings, D1, R2, email delivery and optimizer image. Trusted for: infrastructure and releases.
- P6 External data publisher: UABC timetable and professor-data sources ingested by scripts. Controls document contents, not application code or account identity.

## Assets

- A1 Account credentials, OTP codes and session tokens; compromise permits account access.
- A2 Private messages and attachments; disclosure crosses the sender/recipient boundary.
- A3 User profile data, including birthday, campus, faculty and career.
- A4 User-created posts, reviews, marketplace listings and saved schedules; unauthorized changes undermine integrity.
- A5 D1, R2, email and optimizer capacity; abuse can make the service unavailable or increase cost.

## Wanted

- W1 `(assumed)` Find authentication or OTP bypass that gives P1 access to A1 or another member's account. Where: S1.
- W2 `(assumed)` Find cross-account reads or writes of private messages, media, profile data or saved schedules. Where: S2, S3, S5.
- W3 `(assumed)` Find stored active content or unsafe attachments that execute in another member's browser. Where: S2, S3, S4.
- W4 `(assumed)` Find unbounded unauthenticated or ordinary-member work that threatens service availability or storage cost. Where: S1, S2, S3, S4, S5.
- W5 `(assumed)` Find ways for a non-admin account to read or change all support tickets. Where: S6.
- W6 `(assumed)` Find untrusted timetable data that changes the meaning of schedule results or escapes the intended 2027-1 catalog. Where: S5, S7.

## Not wanted

No exclusions have been stated by the owner.

## Validation

- V1 A finding identifies the lower-trust principal, request or input, code path, missing or bypassed control, affected asset and concrete outcome.
- V2 For cross-account access, show a source-level path using two distinct dummy users and the exact ownership predicate; do not use production accounts.
- V3 For upload or resource-exhaustion findings, show where the body is consumed before a server-side bound and identify a bounded local validation plan. Do not send oversized requests to the deployed site.
- V4 Deployment-dependent controls (WAF rules, edge body limits, container permissions) remain unconfirmed until the operator provides configuration or an isolated reproduction.

## Surfaces

### S1 Identity and registration
- paths: `web/src/app/api/auth/**`, `web/src/lib/auth.ts`, `web/src/lib/registration.ts`
- reached by: P1, P2
- input: email, password, OTP, session cookie, profile changes
- invariants:
  - I1 Session tokens are random, stored as hashes and expire before `currentAccount` accepts them. Enforced: `web/src/lib/auth.ts` `newSession`, `accountForToken`.
  - I2 Registration requires a matching, unexpired, single-use verified-email token. Enforced: `web/src/lib/registration.ts` `consumeVerifiedEmail`; `web/src/app/api/auth/register/route.ts` `POST`.
  - I3 The development admin route rejects requests outside development mode. Enforced: `web/src/app/api/auth/dev-admin/route.ts` `POST`; `web/src/lib/auth.ts` `localAdminAccount`.
- sinks: account creation, session creation and revocation, user updates, email delivery

### S2 Community content and direct messages
- paths: `web/src/app/api/feed/**`, `web/src/app/api/messages/**`, `web/src/app/api/notifications/**`, `web/src/app/api/reviews/**`
- reached by: P2, P3
- input: post and comment text, reply IDs, message recipient, interactions and reports
- invariants:
  - I4 Feed and message handlers require `currentAccount`. Enforced: `web/src/app/api/feed/route.ts` `GET`/`POST`; `web/src/app/api/messages/route.ts` `GET`/`POST`.
  - I5 Direct-message reads select only messages between the authenticated account and requested peer. Enforced: `web/src/app/api/messages/route.ts` `GET`.
  - I6 Replies reference a comment on the same post. Enforced: `web/src/app/api/feed/[id]/comments/route.ts` `POST`.
- sinks: D1 inserts and reads, notifications, member-visible rendering

### S3 Uploaded and served media
- paths: `web/src/lib/media.ts`, `web/src/app/api/media/**`, `web/src/components/media-attachments.tsx`, `web/workers/platform.ts`
- reached by: P2, P3
- input: multipart bytes, filenames, claimed MIME types, media IDs
- invariants:
  - I7 A streaming byte ceiling is enforced before multipart parsing; accepted attachment count, per-file size and MIME types are checked afterward. Enforced: `web/src/lib/bounded-body.ts` `readBoundedFormData`; `web/src/lib/media.ts` `readFormSubmission`.
  - I8 Message attachments are returned only to sender or recipient. Enforced: `web/src/app/api/media/[id]/route.ts` `GET`.
  - I9 Served media sets `nosniff`; non-image attachments use download disposition. Enforced: `web/src/app/api/media/[id]/route.ts` `GET`.
  - I15 New attachment and marketplace uploads reserve space against an atomic per-account quota. Enforced: `web/src/lib/media.ts` `reserveMediaBytes`; `web/src/app/api/marketplace/route.ts` `POST`.
- sinks: R2 writes and reads, D1 metadata, browser downloads

### S4 Marketplace
- paths: `web/src/app/api/marketplace/**`
- reached by: P2, P3
- input: listing fields, price, campus, WhatsApp number, photos
- invariants:
  - I10 Listing creation requires an account and validates fields, photo count, size and image signature. Enforced: `web/src/app/api/marketplace/route.ts` `POST`.
- sinks: D1 listing rows, R2 photos, public contact information

### S5 Schedule generation and saved plans
- paths: `web/src/app/api/solve/**`, `web/src/app/api/plans/**`, `web/src/lib/scheduler.ts`, `web/workers/solver.ts`, `scripts/solve_ortools.py`
- reached by: P2, P6
- input: career, group IDs, preferred teachers, time filters and imported timetable rows
- invariants:
  - I11 A solve request's career, courses and teacher names must exist in the server catalog. Enforced: `web/src/app/api/solve/route.ts` `POST`.
  - I12 Saved-plan reads and changes filter by both plan ID and authenticated user ID. Enforced: `web/src/app/api/plans/[id]/route.ts` `GET`/`PATCH`/`PUT`/`DELETE`.
- sinks: optimizer requests, D1 saved plans, feed schedule posts

### S6 Support administration
- paths: `web/src/app/api/support/**`
- reached by: P2, P4
- input: ticket text, ticket ID and status
- invariants:
  - I13 Only the database role `admin` may list all tickets or change status. Enforced: `web/src/app/api/support/route.ts` `GET`/`PATCH`.
- sinks: support-ticket reads and updates

### S7 Deployment and imported data
- paths: `web/cloudflare.config.ts`, `web/optimizer/**`, `scripts/extract_*.py`, `scripts/scrape_misprofesores.py`
- reached by: P5, P6
- input: Worker bindings, container image reference and external academic documents
- invariants:
  - I14 Production bindings name separate D1, R2, email, rate-limit and optimizer resources. Enforced: `web/cloudflare.config.ts`.
- sinks: deployment configuration, catalog JSON and optimizer service

## Global invariants

- G1 Member-owned private resources use the authenticated user ID in their database read or write predicate. Enforced: `web/src/app/api/messages/route.ts`, `web/src/app/api/plans/[id]/route.ts`.
- G2 Session cookies are HTTP-only, SameSite=Lax and Secure in production. Enforced: `web/src/lib/auth.ts` `sessionOptions`.
