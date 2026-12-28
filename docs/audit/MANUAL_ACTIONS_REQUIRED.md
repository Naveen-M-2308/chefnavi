# What the owner needs to do first

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

**Start with M01–M04.** Identify the live database, restore Vercel read access, confirm a recovery point and preserve the data keys. There is no owner-side prerequisite for local diagnosis. Phase 02 requires the owner's approval. Stop before any live writes, credential rotation, payments or rollout until the relevant gate is met.

Do not send passwords, tokens, connection strings, personal addresses or screenshots containing values. A private dashboard check with a yes/no outcome, deployment commit and aggregate counts is enough.

| ID | Status | When needed | Affected area | Owner steps after approval | Evidence and reason | Can local repairs proceed? |
| --- | --- | --- | --- | --- | --- | --- |
| M01 | MANUAL ACTION REQUIRED | Before any live data change | Production identity and store | Open Vercel → CHEFNAVI → Settings → Environment Variables → Production. Compare the database target of MONGO_URI privately with Atlas → Database → Browse Collections. Confirm the intended trading database, its approved restaurants, in-stock menu and operator accounts. Tell the engineer only which environment is authoritative and the expected counts. | The public store returned no dishes or restaurants. Local profiles point at three databases. Wrong-target changes could overwrite another dataset. | Yes, local work |
| M02 | BLOCKED | Private deployment review | Vercel access | Use the existing signed-in browser or run vercel login and vercel whoami with an installed Vercel CLI. Select the correct team, then Project → Settings → Git and Deployments → Production → Logs. Confirm the branch and SHA, preview permissions and last known-good deployment. Grant only necessary access. | Project link exists. Direct project metadata returned HTTP 403 and the local session expiry is past. The CLI is cached but absent on PATH. Session refresh was outside analysis scope. | Yes, except private checks |
| M03 | MANUAL ACTION REQUIRED | Before migrations, catalog repair or key changes | Restore point | In Atlas → Database → Clusters → chosen deployment → Backup → Snapshots, confirm the latest restorable point and retention. If unavailable, arrange a protected backup and an empty, separate restore target. Confirm a restore rehearsal and key custody before writes. | No .cnbackup file was found here. Atlas snapshots, privileges and restore time remain unknown. The local backup utility needs protected settings. | Yes, isolated tests |
| M04 | MANUAL ACTION REQUIRED | Before identity migration or customer writes | PII protection | In the approved secret manager and Vercel → Settings → Environment Variables, verify stable, separate DATA_ENCRYPTION_KEY, DATA_LOOKUP_HMAC_KEY and key version for each environment. Preserve prior keys. Check JWT_SECRET and DELIVERY_OTP_SECRET are distinct and at least 32 characters. Have the data owner approve a recoverable migration. | The main local profile lacks the data keys. The lookup fallback changes on restart. Enabling encryption without reconciling existing hashes could interrupt sign-in. | Yes, synthetic identities |
| M05 | READY | Current read diagnostics | Atlas reads | No action for this machine today. Production owner should check Atlas → Security → Database & Network Access → Database Users and IP Access List for each workload. Prefer scoped read access and limited egress. Do not broaden public access to troubleshoot DNS. | All three configured profiles answered with the application resolver. Primary local and fresh profiles have readWrite capability. A read role saw no collections. | Yes |
| M06 | MANUAL ACTION REQUIRED | Before push or merge | GitHub access | Open the origin repository → Settings → Collaborators and teams, then Rules → Rulesets. Confirm write access to a repair branch, review ownership, required checks and environment approvals. Local read check is git ls-remote --heads origin. | Seven remote branch references were readable. This does not prove identity, write rights or protection. Existing edits need owner review. | Yes, no push |
| M07 | MANUAL ACTION REQUIRED | Before production admin and partner validation | Email delivery | Project → Settings → Environment Variables → Preview and Production. Confirm SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS. In the provider dashboard confirm sender authorization. Prepare disposable admin, restaurant and rider inboxes for Phase 02. | Production admin MFA and partner email verification depend on mail. Automated tests used doubles. Arrival mail explicitly selects Gmail. | Yes |
| M08 | BLOCKED | Before taking online payments | Razorpay | Dashboard → Accounts & Settings → Webhooks in test mode. Verify the HTTPS receiver /api/razorpay/webhook, payment.captured, order.paid and refund.created, refund.processed, refund.failed. Check matching key mode, server webhook secret and event history privately. Review live activation and refunds separately before accepting money. | Local credentials indicate test mode, local webhook secret absent. Live mode and callbacks unavailable for verification. COD tests remain possible. | Yes, mocked payment or COD |
| M09 | MANUAL ACTION REQUIRED | Before inventory image workflow | Cloudinary | Cloudinary Console → Settings → API Keys. Confirm the intended account, upload and deletion access, quotas and the three CLOUDINARY settings in Preview then Production. Keep secrets server-side. | No local Cloudinary configuration. Tests substituted upload responses. | Yes |
| M10 | MANUAL ACTION REQUIRED | Before relying on the previously shared key | Google Maps key custody | In the owning project → APIs & Services → Credentials, restrict the browser key to approved website origins and necessary APIs. Replace the previously shared key if still active, check use and retire it after controlled cutover. Never paste it into chat. | A key was shared previously. No assertion that the current local key is the same. The active default is open maps. | Yes |
| M11 | OPTIONAL | Only for Google mode | Maps billing and Google sign-in | Cloud Console → Billing → My projects, match the key project to a linked active account. In APIs & Services → Enabled APIs check Maps JavaScript, Geocoding, Places and Routes as used. Configure quotas and budgets. For login, check Google Auth Platform → Clients → Web client → Authorized JavaScript origins. Ensure browser and server client IDs match. | Billing and referrer restrictions cannot be inferred from file presence. Local OAuth client IDs match. Open routing does not require Google billing. | Yes |
| M12 | MANUAL ACTION REQUIRED | Before commercial map traffic | Map operations | Choose the approved tile, route, POI and geocode services. Check provider plans, attribution, caching permission, expected geographic coverage and request limits. Confirm mobile reference pins for Kethanur, Palladam and Tiruppur with a consenting test rider. | Public services give estimates. Single-result selection can be geographically ambiguous. Browser emulation cannot verify entrances or background behavior. | Yes |
| M13 | OPTIONAL | For persistent push or shared rate limits | Realtime and traffic control | Confirm the host serving the socket handshake, allowed origins, browser session path and VITE_SOCKET_URL. Review shared rate-store access in Upstash → Database → REST API if chosen. | The Vercel entry serves the Express app. No socket server attaches there. The default browser uses polling remotely. Upstash credentials are absent locally. | Yes |
| M14 | OPTIONAL | Only for extra login providers | SMS, phone identity | Choose whether Vonage, Twilio, Firebase phone and Truecaller should be exposed. Confirm provider project ownership, consent, quotas and matching environment scopes before enabling a provider. | Backend paths exist. The storefront currently uses password, Google and email OTP. | Yes |
| M15 | READY | Local diagnostics | Development runtime | No action. Node 24.15.0 and npm 12.2.3 matched the project runtime and the installed tree resolved. Keep the lockfile during baseline comparison. | Lint and a separate build passed. No install needed for this phase. | Yes |
| M16 | NOT APPLICABLE | Unless using a branded custom domain | DNS | The supplied vercel.app hostname resolved and served HTTPS. If a custom domain is intended, check Project → Settings → Domains and registrar DNS before switching. | No custom host was requested or verified. DNS zone ownership was not needed for the supplied host. | Yes |
| M17 | MANUAL ACTION REQUIRED | Before testing a writable preview | Preview isolation | Deployment owner should designate a separate empty or sanitized database, separate test mail and payment settings, CORS_ORIGIN and rollback candidate. In Vercel, confirm Preview variables do not target Production. | No verified preview URL or environment separation. Developer startup can add records automatically. | Yes, test fixtures only |

## Configuration evidence

The flags describe files on disk only. Y means a nonempty assignment was parsed, 0 means blank, ? suggests a placeholder and – means absent. A populated file does not establish credential validity, deployment scope, billing or administrator rights. `.env.production-fresh`, `.env.production-readonly` and `verceldepoly.env` are auxiliary files. The Express loader names `.env` at `server.js:2`. Vite exposes client-prefixed values to the browser. Never place server secrets in client variables.

| Key | .env | .env.example | .env.local | .env.production-fresh | .env.production-readonly | verceldepoly.env | First code reference |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ADMIN_BOOTSTRAP_EMAIL | Y | – | – | Y | – | – | scripts/init-production-db.js:54 |
| ADMIN_BOOTSTRAP_NAME | – | – | – | – | – | – | scripts/init-production-db.js:78 |
| ADMIN_BOOTSTRAP_PASSWORD | Y | – | – | Y | – | – | scripts/init-production-db.js:54 |
| ADMIN_MFA_REQUIRED | – | Y | – | – | – | Y | services/adminLogin.js:11 |
| ALLOW_LOCAL_SMS_OTP | – | Y | – | – | – | Y | routes/otpRoutes.js:86 |
| BACKUP_KEY_BASE64 | – | – | – | – | – | – | scripts/backup.js:72 |
| BACKUP_SOURCE_URI | – | – | – | – | – | – | scripts/backup.js:71 |
| BCRYPT_SALT_ROUNDS | Y | – | – | – | – | – | No direct runtime reference found |
| CHROME_CHANNEL | – | – | – | – | – | – | live/browser.test.js:12 |
| CLOUDINARY_API_KEY | – | – | – | – | – | – | services/imageUpload.js:48 |
| CLOUDINARY_API_SECRET | – | – | – | – | – | – | services/imageUpload.js:49 |
| CLOUDINARY_CLOUD_NAME | – | – | – | – | – | – | services/imageUpload.js:47 |
| CORS_ORIGIN | – | Y | – | – | – | Y | server.js:26 |
| DATA_ENCRYPTION_KEY | – | – | – | – | – | – | models/User.js:12 |
| DATA_ENCRYPTION_KEY_VERSION | – | – | – | – | – | – | services/crypto.js:23 |
| DATA_LOOKUP_HMAC_KEY | – | – | – | – | – | – | services/crypto.js:32 |
| DELIVERY_OTP_SECRET | – | 0 | – | – | – | Y | middleware/auth.js:7 |
| ENABLE_LIVE_REFUNDS | – | Y | – | – | – | Y | services/refunds.js:26 |
| GOOGLE_CLIENT_ID | Y | 0 | – | – | – | Y | routes/authRoutes.js:10 |
| GOOGLE_CLIENT_SECRET | Y | – | – | – | – | Y | No direct runtime reference found |
| GOOGLE_REDIRECT_URI | Y | – | – | – | – | Y | No direct runtime reference found |
| JWT_SECRET | Y | 0 | – | – | – | Y | middleware/auth.js:7 |
| LIVE_PORT | – | – | – | – | – | – | live/server.js:201 |
| LIVE_RIDER_KEY | – | – | – | – | – | – | live/server.js:200 |
| LOCALAPPDATA | – | – | – | – | – | – | scripts/check-mobile.js:9 |
| MOBILE_TEST_PORT | – | – | – | – | – | – | scripts/mobile-test.js:13 |
| MONGODB_URI | – | – | – | – | – | – | scripts/seedSecureAccounts.js:44 |
| MONGO_URI | Y | Y | – | – | – | Y | config/db.js:4 |
| NODE_ENV | – | – | – | – | – | – | config/db.js:26 |
| NOMINATIM_URL | – | – | – | – | – | – | live/server.js:25 |
| OSRM_URL | – | – | – | – | – | – | services/telemetry.js:51 |
| OVERPASS_URL | – | – | – | – | – | – | services/geocoding.js:352 |
| PHOTON_URL | – | 0 | – | – | – | – | scripts/migrate-delivery.js:47 |
| PORT | Y | Y | – | – | – | Y | server.js:22 |
| PROD_FRESH_MONGO_URI | Y | – | – | Y | – | – | scripts/init-production-db.js:91 |
| PROD_READONLY_MONGO_URI | – | – | – | – | Y | – | No direct runtime reference found |
| RAZORPAY_KEY_ID | Y | 0 | – | – | – | Y | services/payments.js:12 |
| RAZORPAY_KEY_SECRET | Y | 0 | – | – | – | Y | routes/razorpayRoutes.js:19 |
| RAZORPAY_WEBHOOK_SECRET | – | 0 | – | – | – | 0 | routes/razorpayRoutes.js:29 |
| RESTORE_TEST_URI | – | – | – | – | – | – | scripts/backup.js:71 |
| SEED_ADMIN_PASSWORD | Y | – | – | – | – | – | No direct runtime reference found |
| SEED_DELIVERY_PASSWORD | Y | – | – | – | – | – | No direct runtime reference found |
| SEED_RESTAURANT_PASSWORD | Y | – | – | – | – | – | No direct runtime reference found |
| SMTP_HOST | – | Y | – | – | – | Y | routes/authRoutes.js:266 |
| SMTP_PASS | Y | 0 | – | – | – | Y | routes/authRoutes.js:263 |
| SMTP_PORT | – | Y | – | – | – | Y | routes/authRoutes.js:267 |
| SMTP_USER | Y | 0 | – | – | – | Y | routes/authRoutes.js:263 |
| TRUECALLER_CLIENT_ID | Y | – | – | – | – | Y | No direct runtime reference found |
| TWILIO_ACCOUNT_SID | – | – | – | – | – | – | routes/otpRoutes.js:54 |
| TWILIO_AUTH_TOKEN | – | – | – | – | – | – | routes/otpRoutes.js:54 |
| TWILIO_PHONE_NUMBER | – | – | – | – | – | – | routes/otpRoutes.js:54 |
| UPSTASH_REDIS_REST_TOKEN | – | – | – | – | – | – | middleware/security.js:56 |
| UPSTASH_REDIS_REST_URL | – | – | – | – | – | – | middleware/security.js:55 |
| USE_IN_MEMORY_FALLBACK | Y | Y | – | – | – | Y | config/db.js:26 |
| VALHALLA_URL | – | 0 | – | – | – | – | routes/mapRoutes.js:131 |
| VERCEL_BRANCH_URL | – | – | – | – | – | – | server.js:30 |
| VERCEL_OIDC_TOKEN | – | – | Y | – | – | – | No direct runtime reference found |
| VERCEL_URL | – | – | – | – | – | – | server.js:29 |
| VITE_FIREBASE_API_KEY | – | – | – | – | – | – | routes/otpRoutes.js:231 |
| VITE_GOOGLE_CLIENT_ID | Y | 0 | – | – | – | Y | src/components/AuthModal.jsx:4 |
| VITE_GOOGLE_MAPS_API_KEY | Y | 0 | – | – | – | Y | scripts/mobile-test.js:30 |
| VITE_GOOGLE_MAP_ID | – | 0 | – | – | – | – | src/components/EntranceMap.jsx:265 |
| VITE_MAPLIBRE_STYLE_URL | – | – | – | – | – | – | src/navigation/openRouting.js:12 |
| VITE_MAP_PROVIDER | – | 0 | – | – | – | – | scripts/mobile-test.js:27 |
| VITE_RAZORPAY_KEY_ID | Y | 0 | – | – | – | Y | No direct runtime reference found |
| VITE_SOCKET_URL | – | 0 | – | – | – | – | scripts/mobile-test.js:29 |
| VITE_TILE_URL | – | 0 | – | – | – | – | src/tracking/Trip.jsx:52 |
| VITE_TRUECALLER_CLIENT_ID | Y | – | – | – | – | Y | No direct runtime reference found |
| VITE_VALHALLA_URL | – | 0 | – | – | – | – | scripts/mobile-test.js:28 |
| VONAGE_API_KEY | – | – | – | – | – | – | routes/otpRoutes.js:30 |
| VONAGE_API_SECRET | – | – | – | – | – | – | routes/otpRoutes.js:30 |
| VONAGE_FROM_NAME | – | – | – | – | – | – | routes/otpRoutes.js:30 |

This inventory includes optional scripts, test harnesses and OS-supplied names. See [security](SECURITY_AUDIT.md) for key handling and [deployment](DEPLOYMENT_AUDIT.md) for read access.

## Dashboard references

- [GitHub repository access](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/managing-teams-and-people-with-access-to-your-repository) and [Vercel environment scopes](https://vercel.com/docs/environment-variables/managing-environment-variables) cover M02 and M06.
- [Atlas IP access](https://www.mongodb.com/docs/atlas/security/ip-access-list/) and [Atlas backup](https://www.mongodb.com/docs/atlas/backup/cloud-backup/overview/) cover M03 and M05.
- [Razorpay payment webhook setup](https://razorpay.com/docs/webhooks/setup-edit-payments/) covers M08. [Google Maps key restrictions](https://developers.google.com/maps/api-security-best-practices) and [SKU pricing](https://developers.google.com/maps/billing-and-pricing/pricing) cover M10 and M11.
