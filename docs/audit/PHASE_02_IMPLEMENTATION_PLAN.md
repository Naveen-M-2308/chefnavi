# Phase 02 implementation and release plan

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

**Proposed only.** Phase 01 ends with this assessment. Owner approval is needed to start repairs. Production writes, use of live payment services and publication have separate operational gates. No roadmap step was executed as a repair.

## First owner decisions

1. Confirm the trading environment and expected menu, restore project access, verify backups and retain every data-key version. See [M01–M04](MANUAL_ACTIONS_REQUIRED.md).
2. Confirm the release branch, reviewed existing changes and protected preview resources. Identify technical owners for Atlas, Vercel, GitHub, cash reconciliation and rollback. See M05–M06 and M17.
3. Confirm intended restaurant visibility, rider renewal policy, cancellations and retention. Decide which providers the product actually offers before enabling any paid service. Resolve M07–M14 only as relevant. Node and the supplied default host require no new owner action for local diagnostics.

## Safest execution sequence

The P0 investigation starts first. Isolated regression cases and defensive local fixes can proceed while private access is pending, after approval. The P0 correction depends on the cause. If a release or configuration mismatch alone explains it, prioritize a narrow, independently reviewed correction through the same preview and rollback checks. Avoid bundling unrelated feature work into emergency recovery.

| Stage | Outcome | Register references | Suggested owner | Dependency and action | Acceptance |
| --- | --- | --- | --- | --- | --- |
| 0 | Confirm incident and freeze release inputs | CN-DEP-001, CN-DEP-002, CN-DEP-003 | Release owner, database owner | M01–M06, M17. Check scope, inventory, history, recovery and ownership. Preserve pre-existing work and all historical key versions. Isolate preview before any writes. | Authoritative deployment and DB identified privately, baseline counts recorded, a tested backup and compatible rollback identified. Proposed release contents reproduce from a reviewed checkout. |
| 1 | Make local startup and sensitive operations safe | CN-DB-003, CN-SEC-001, CN-SEC-002, CN-SEC-003, CN-SEC-004, CN-SEC-005, CN-SEC-006, CN-BE-003 | Backend, security, operations | Local fixtures may start once Phase 02 is approved. Live data requires stage 0. Apply M04, M10 and shared limiter decision M13. | Remote seed disabled by default. Enforce recoverable key versions, protected writes, atomic refresh, field projections, deletion safeguards and tested limiter failure policy. Cross-restart lookups, least-privilege views and recovery pass. |
| 2 | Restore catalog eligibility and data integrity | CN-DB-001, CN-DB-002, CN-DB-004, CN-BE-001, CN-BE-004 | Data owner, backend, restaurant operations | Stages 0–1 for persistent work. Separate missing, orphaned and intentionally historical data. Review pickup and delivery points, owner and operator links. Never infer missing addresses or OTP events. | Approved, open kitchens with valid pickups and in-stock items appear across browse, quote and checkout. Rejected, suspended, missing and closed states follow one approved policy. Public incident stays open until post-release confirmation. |
| 3 | Protect checkout, refunds, assignment and earnings | CN-PAY-001, CN-BE-002, CN-BE-005 | Payments, backend, dispatch | Stages 1–2, M08 test mode, M17. Use one idempotency contract, recoverable ledger updates, bounded offer renewal and operator reconciliation. | Duplicate and interrupted requests converge on one order, one active rider, one payout and the expected gateway balance. Orphaned offers and expired rounds trigger recovery. |
| 4 | Restore rider and customer navigation | CN-FE-001, CN-MAP-001, CN-MAP-002, CN-MAP-003, CN-MAP-004, CN-MAP-005, CN-BE-006 | Maps, delivery and web | Stages 1–3 for full journey. M10–M13, M17. Align owner proof and map boundaries, show provider capabilities, fix retry and GPS states, ensure socket fallback and resume. | Exact entrance survives checkout and handoff. Authorized guest and owner tracking work. A rider can self-accept, Start, recover and complete a field trip. Manual pin remains clearly distinct from live GPS. |
| 5 | Complete user and operator screens | CN-FE-002, CN-FE-003, CN-FE-004, CN-FE-005, CN-FE-006, CN-FE-007, CN-FE-008, CN-FE-009, CN-FE-010 | Customer, kitchen, admin and design | Contract changes from stages 1–4. M07, M09, optional M14. Owner approves cancellation rules, legal links, contact destination, promotions and operator access. | Browse by kitchen, constrain basket, show real offers, enable cancellation, reviews and recovery, confirm support delivery. Page admin lists, expose masked audit views and validate status errors, keyboard paths, retry and destructive confirmations. |
| 6 | Bound work and collect a representative baseline | CN-PERF-001, CN-PERF-002, CN-PERF-003 | Frontend, backend and QA | Populated isolated preview, fixed release input and test conditions. Measure before tuning. | Separate current status from history, coalesce requests, page results and optimize measured LCP assets. Recheck access controls, map responsiveness, data freshness and catalog visibility. |

All 38 IDs have a primary stage. Their original severity, evidence, complexity and manual dependencies are in the [issue register](COMPLETE_ISSUE_REGISTER.md). Stage order reflects safety dependencies. A later low-priority enhancement does not need to delay a separately validated critical restoration.

## Backup, recovery and data corrections

- Before persistent work, establish an encrypted, restorable recovery point. Record its scope, time, retention, authorized custodian and separately protected keys. Agree on tolerable data loss and recovery time. Restore only into a new empty, controlled target. Check collection totals, index definitions, sample synthetic identity lookups and cross-collection counts. Keep private data out of reports.
- Prepare a dry-run reconciliation proposal using internal references and aggregate deltas. Ask the data owner to resolve ambiguous restaurant ownership, rider bindings and old orders. Retain settled history. Quarantine uncertain changes, use repeatable batches and verify affected counts after each batch.
- For identity protection, support old and new formats through a transition window. Verify lookup and secret versions before enforcing a unique index. Resolve conflicts first. Rehearse reversal and restart before cutover. Do not enable a new key blindly on old data.
- Separate emergency stock recovery from schema work. Prefer the smallest reversible correction validated against the actual release. Recheck accurate pickup pins, delivery region and actor login links before taking new orders.

## Regression suite and preview gates

| Journey | Required evidence in an isolated environment |
| --- | --- |
| Baseline | Clean reviewed branch with intended modules, lockfile, Node 24, lint, build, selected 36 checks and new regression coverage. Review excluded startup, backup and migration tests separately before any run. |
| Customer | Guest and registered customer. Login, reload, search, stock change, mixed basket, add/remove, coupons, ₹498/₹499 boundary, tax, exact pin, edited address, stale price, duplicate order, cancellation, history, review and support receipt. |
| Restaurant | Two distinct synthetic kitchens. Successful login, rejection and resubmission, profile, media, menu CRUD, stock, scoped order views, prepare, reject, ready, pickup code refresh and accurate paid revenue. |
| Delivery | Approved and pending synthetic partners. Permission denied and recovered, accuracy and stale checks, radius boundary, simultaneous claims, all offers expired, release, restaurant Start, pickup OTP, customer Start, issue handling, completed history and earnings. |
| Navigation | Public reference places in Kethanur, Palladam and Tiruppur. Confirm the same pin after save, reload, route, off-route turn, road endpoint, guest tracking and driver restart. Test live foreground GPS on a consenting phone using HTTPS. Observe loss of visibility and recovery. |
| Admin and permissions | MFA with test mail, role changes, suspension, operator eligibility, search and page two, scoped exports, masked defaults, logged reveal, archive and restoration. Use expected permission cases on owned fixtures only. |
| Payments and completion | Test keys only. Capture, callback delay, duplicate notifications, failed payment, COD retry, cancellation, pending and full refund, interruption between writes and reconciliation. Confirm one ledger result per transaction. |
| Accessibility and performance | Keyboard and focus, mobile breakpoints, error visibility and accessible status. Compare repeated populated lab runs, field metrics when available, map load, API percentiles, planner costs, query counts and browser memory. |
| Network and recovery | Simulate provider outage, tab sleep, offline transition and restored connection in fixtures. Confirm retry boundaries, no duplicate settlement, polling fallback, return of offers and correct owner updates. |

Use a protected preview with independent database and service credentials, visible test labeling, restricted access, synthetic content and test gateway callbacks. Confirm the production environment cannot receive test writes. The acceptance record should show revision, environment alias, aggregate counts, pass/fail evidence, measurement conditions and unresolved risks without secrets.

## Release and stop conditions

1. After review, choose a known-good application rollback compatible with the database and key versions. Confirm the operations owner is available. Require separate authorization before publication or live data work.
2. Verify the preview checkout across all four roles. Hold release for an empty intended catalog, improper access, loss of pin accuracy, unaccounted money, missing recovery evidence or an unresolved critical regression. Keep unverified paid features disabled until their gates pass.
3. After an approved rollout, check public readiness, menu and restaurant counts, shell, cache freshness and expected role redirects. Use authorized operational metrics for order creation, duplicate charges, stale assignments, telemetry freshness, payout differences and refunds. Any controlled live transaction requires explicit permission and accounting.
4. If thresholds fail, stop new affected transactions, preserve logs, notify operations through the agreed process and use the compatible application rollback. Reconcile orders, payments and rider earnings recorded since the backup before any data restoration. Never overwrite newer orders with an older snapshot as an automatic rollback.
5. Close each issue only with reproducible evidence and update the matrix. Keep unresolved provider or field work explicitly open.
