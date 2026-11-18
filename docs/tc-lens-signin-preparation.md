# TC Lens sign-in — implemented, awaiting provider configuration

Supersedes the earlier inert preflight notes. The actual host-side flow is now implemented in `class-tcnexus-tradecheetah-auth.php` and Angular's `TradeCheetahAuthService` / callback page. It is disabled until server configuration explicitly enables it with a nonempty secret.

## Routes and exact callback

Register with TradeCheetah: `https://dev.tcnexus.tv/tc-auth/callback`.

This is a real Angular route: it captures the temporary authorization code and state, immediately removes them from browser history, and POSTs them with a tab-only browser proof to WordPress. No reverse proxy or backend callback URL is needed. The frontend host must retain its existing SPA fallback for direct visits to this route.

WordPress endpoints under `/wp-json/tcnexus/v1/tc-auth/`:
- `GET settings`: enabled flag and callback URL only, no secret.
- `POST start`: browser challenge in, server-generated authorization URL and state out.
- `POST exchange`: code, state and tab-only proof in; an existing-format Nexus session out.

## Server configuration

Use `wordpress-dev/tc-lens-oidc-config.example.php` as a template in private wp-config.php/server configuration. Keep the client secret out of the repository, frontend, logs and archives. Set `TCNEXUS_TC_OIDC_ENABLED` true only after callback registration and staging deployment; `TCNEXUS_TC_OIDC_FRONTEND_ORIGIN` is `https://dev.tcnexus.tv`.

The server requires PHP 8.0+ with OpenSSL for sign-in; otherwise the enabled flag fails closed. No separate OIDC WordPress plugin is required.

Issuer, discovery and endpoints are pinned to the public TradeCheetah metadata. Changed provider metadata fails closed and requires review. RS256 uses namespaced firebase/php-jwt 7.2.1, pinned with provenance/license. The adapter validates issuer, audience/authorized party, signature/key, expiry, issued-at and nonce. S256 verifier and nonce remain server-side in one-use five-minute state; a separate tab-only proof binds the callback to the initiating browser. No provider tokens are persisted or returned. Authentication endpoints send no-store headers including errors.

## Account behavior

Verified issuer+subject creates/selects a deterministic subscriber account. Email never links an existing account. Unverified/missing provider email is not stored as WordPress recovery email; optional email is only returned for display. Existing password users/admins are preserved. Returning provider accounts retain their tier. An existing password user's paid tier is NOT automatically copied to a new provider identity: migration remains an explicit decision before learner cutover.

The TradeCheetah button appears in the existing login/signup modal only when the server reports enabled. Existing login remains available. No provider logout, offline scope, prompt=login, user deletion or account cutover is enabled.

## Verification and remaining live checks

Signed simulated provider tests cover start/code exchange, matching PKCE verifier, browser proof, replay/expired state, bad signature/issuer/audience/nonce/algorithm/key, missing required claims, authorized-party/access-token-hash mismatch, colliding/missing emails and paid provider-user preservation. Browser service tests cover callback state/expiry/error handling, one-shot tab storage and return-to-lesson behavior.

Still required: deploy both sides; register the callback; configure the confidential secret privately; test with real TradeCheetah staging accounts. This verifies actual client credentials, popup sign-in/storage behavior, tutor and scheduled AI responses. No successful live provider login is claimed by local simulation.

Final review: independent read-only review reported no important/critical findings. The minor issued-at tolerance inconsistency was aligned with the verifier's strict clock checks. Keep the WordPress server clock synchronized. Optional access-token/code hash claims are validated when present. Public login-start throttling uses REMOTE_ADDR; deployments behind a shared proxy should assess the network-wide 30/minute limit before wider rollout.
