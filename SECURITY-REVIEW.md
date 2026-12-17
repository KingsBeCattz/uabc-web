# Security review — 2026-12-17

## Scope and method

Source-only review of the current `main` checkout (`c4a9786`) and the 27 changed files between `origin/main` (`92b3a15`) and this checkout. The branch review identifies defects introduced by those changes; the codebase review also examines authentication, authorization, uploads, storage, schedules and deployment boundaries. No application code was executed, no production endpoint was probed, and no dependency advisory query or independent verifier was run. This is a bounded first pass, not a completed multi-agent audit under Cloudflare's full workflow.

Source paths checked include `web/src/app/api/auth/**`, `web/src/app/api/feed/**`, `web/src/app/api/messages/**`, `web/src/app/api/media/**`, `web/src/app/api/plans/**`, `web/src/app/api/solve/**`, `web/src/app/api/support/**`, `web/src/lib/auth.ts`, `web/src/lib/registration.ts`, `web/src/lib/media.ts`, `web/src/lib/db.ts`, `web/workers/platform.ts` and `web/cloudflare.config.ts`. The UI and data-extraction changes in the diff were scanned for new trust-boundary crossings; this pass did not include a full dependency or runtime assessment.

## Findings

### F1 — Medium — Multipart bodies are parsed before their size is bounded (introduced since `origin/main`)

- **Attacker and path:** An authenticated member submits a multipart post, comment or direct message with an oversized part to `POST /api/feed`, `POST /api/feed/[id]/comments` or `POST /api/messages`.
- **Evidence:** `web/src/lib/media.ts` calls `request.formData()` at line 34; only afterward does `readFormSubmission` count files, check `File.size` and convert accepted files to buffers. `web/src/app/api/messages/route.ts` independently calls `request.formData()` at line 42 before reaching the same checks. The feed and comment handlers use `readSubmission`.
- **Boundary/result:** The member controls request-body size, while parsing and allocation occur in the shared Worker before the application rejects it. The exact maximum impact depends on Cloudflare's edge body limit and Worker memory settings, which were not checked here.
- **Fix:** Enforce a total request-body ceiling before multipart parsing, reject oversized `Content-Length` when present, and use a bounded streaming parser or an upload path with enforced per-part limits. A header check alone is insufficient because the header may be absent or false.
- **Validation:** In an isolated local Worker with dummy credentials, send a multipart body just above the intended total limit and verify rejection before full parsing or allocation. Do not test against production.

### F2 — Medium — Replaced media leaves R2 objects behind (codebase finding; predates the reviewed diff)

- **Attacker and path:** An authenticated member repeatedly updates avatar or banner through `POST`/`PATCH /api/auth/profile`.
- **Evidence:** `web/workers/platform.ts` `storeMedia` writes each upload under a new random R2 key. `web/src/app/api/auth/profile/route.ts` replaces `users.avatar_data` and `users.banner_data` with those keys. No R2 deletion path exists in `web/workers/platform.ts` or the profile route. The new `saveMedia` in `web/src/lib/media.ts` also writes an R2 object before inserting its metadata row, leaving an object if insertion fails.
- **Boundary/result:** An ordinary member can make stored objects accumulate without an application quota. This can increase storage cost; the amount is bounded per request but not per account over time.
- **Fix:** Add a per-account media quota and an R2 cleanup path for replaced or unreferenced keys. For new attachments, record a pending upload and delete the R2 object if the metadata insert fails.
- **Validation:** In an isolated R2 fixture, replace a dummy avatar twice and compare object keys and count before and after cleanup.

## Needs validation

- **OTP concurrency:** `web/src/lib/registration.ts` reads `attempts`, increments it in a separate statement, then checks the code. Concurrent requests may all read a value below five before increments commit. Confirm against isolated D1 concurrency semantics; a conditional atomic update or transaction would make the five-attempt invariant explicit.
- **Login throttling:** `POST /api/auth/login` has no application-level attempt limiter. The repository only configures an OTP-send limiter. Ask the operator whether Cloudflare WAF or rate-limit rules protect login before assessing credential-stuffing exposure.
- **Development admin reachability:** `/api/auth/dev-admin` relies on `NODE_ENV=development` and the request URL hostname. Confirm that the development server is never reachable from an untrusted network; a remote request with a forged `Host` header could otherwise satisfy the hostname check when `Origin` is absent.

## Branch review verdict

The new media-upload path introduces F1. The reviewed changes did not reveal a source-level bypass of message attachment ownership: `GET /api/media/[id]` checks sender or recipient for message media. Post and comment media follow the feed's authenticated-viewer visibility model. F2's profile replacement path predates the diff; the new attachment path adds another way to leave orphan objects. The threat model in `THREAT-MODEL.md` is a draft pending owner review.

## Remediation and verification — 2026-12-17

- **F1 addressed:** `web/src/lib/bounded-body.ts` limits streamed request bytes before multipart or JSON parsing. Feed, comments and messages cap multipart bodies at 31 MB; profile and marketplace cap at 7 MB; login and registration JSON cap at 4 KB. The application returns 413 when these ceilings are crossed.
- **F2 addressed for new writes:** R2 objects are deleted when a profile image is replaced or a new attachment/listing write fails. Attachment and marketplace uploads reserve bytes against an atomic 100 MB per-account quota in D1. Existing orphan R2 keys are not automatically identified or deleted.
- **OTP concurrency addressed:** The attempt count is incremented with one conditional `UPDATE ... RETURNING`, and successful verification can set its token once.
- **Login throttling added:** A separate Cloudflare rate-limit binding checks both IP and normalized email at 20 attempts per minute. Cloudflare's per-location rate limit is approximate; no saturation test was run against production.
- **Development admin hardened:** `/api/auth/dev-admin` requires development mode, a local URL, a matching `Origin`, and explicit `RUTA_ENABLE_DEV_ADMIN=1` opt-in. The production route returned 403.
- **Local checks:** 21 Vitest tests passed; TypeScript typecheck (after regenerating Next route types), Vinext build and Cloudflare deployment dry run passed. New tests cover bounded multipart parsing, quota rejection and ten competing OTP guesses.
- **Production checks:** After deploying Worker version `c0cb7050-1548-428b-862a-b9a5bbc0868e`, ten small requests to `https://uabc.app` checked the homepage (200), anonymous profile/messages/media/schedule/support access (401), development admin (403), invalid login (401), oversized login JSON (413), and invalid OTP (400). No production upload stress test or authenticated production mutation was run.
- **D1 migration:** `0007_media_usage.sql` was applied directly and recorded in `d1_migrations` because the remote history already had older migration filenames missing from its record. The production schema now contains `media_usage` and `marketplace_photos.size`; the older history mismatch remains for a separate reconciliation.
