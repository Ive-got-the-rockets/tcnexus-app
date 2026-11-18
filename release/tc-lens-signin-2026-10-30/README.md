# TC Lens sign-in release — 30 October 2026

This release supersedes the earlier `tc-lens-2026-10-30` package. It includes the implemented sign-in flow, callback and signed-token validation. It remains disabled until configured.

## Uploads

1. Back up the current frontend and `wp-content/plugins/tcnexus-lms/` runtime files. Preserve the database, uploads and private wp-config.php.
2. Upload `tcnexus-lms.zip` through WordPress's replace-existing plugin flow, or extract its `tcnexus-lms/` directory under `wp-content/plugins/`. Use the FULL plugin package: the server adapter and namespaced JWT dependency/license are required, not just the REST API file.
3. Extract CONTENTS of `frontend.zip` into the existing frontend deployment root, or deploy with the existing frontend host. Do not put the frontend archive in WordPress. Keep the SPA route fallback so direct visits to `/tc-auth/callback` return the Angular app.
4. Initially leave TradeCheetah sign-in disabled. Verify `/wp-json/tcnexus/v1/tc-auth/settings` returns `enabled: false` with no-store headers and existing login still works.
5. Give Arun `ARUN-HANDOFF.md`; he registers `https://dev.tcnexus.tv/tc-auth/callback` and provides the secret privately. Configure the constants using `CONFIG-TEMPLATE.php` in private server configuration, then enable and live-test.
6. No account deletion, email-based linking, paid-user migration or learner password-login cutover is included. Agree that separately before disabling existing learner login.

Production retains Layout 0 as default. For Layout 1 staging test use `/tc-lens-layout-01?courseId=<course>&lessonId=<lesson>`. Local development course links use Layout 1.

## Verification

106 frontend unit tests and 73 contract checks pass. Signed simulated server tests cover code exchange, PKCE, tab proof, signature/issuer/audience/nonce/expiry, replay/expired state, invalid algorithm/key, authorized party, access-token hash, colliding/missing emails and preservation of returning provider users' paid tiers. Existing backend save/identity/trade regressions pass. The production build passes with existing bundle/stylesheet budget warnings.

Browser verified invalid callback rejection and immediate URL cleanup. This is not a successful live TradeCheetah login test. The app still blocks localhost; real provider sign-in, pane popup, tutor and scheduled AI messages must be tested on dev after configuration.

`manifest.json` records archive and per-file SHA256 hashes. Archives contain runtime assets, current existing frontend/builder work and the bundled dependency license; no tests, config secrets, database, local fixtures or server configuration are included. `CONFIG-TEMPLATE.php` contains blank/disabled values only and is not loaded automatically.

Rollback: disable TradeCheetah sign-in in private configuration, then restore the previous plugin and frontend together. Existing learner/admin accounts remain intact. New provider-created accounts, if any after activation, are ordinary subscriber accounts; do not delete or migrate them automatically during rollback.

No remote deployment or email to Arun was performed by this implementation.

Final independent review found no important/critical issues; a minor issued-at tolerance inconsistency was corrected and server tests rerun. Server clock synchronization is required. Optional ID-token code/access-token hashes are verified. Login starts are throttled at 30/minute per REMOTE_ADDR; review that limit for shared-proxy deployment before wider rollout. PHP 8.0+ and OpenSSL are required for sign-in.
