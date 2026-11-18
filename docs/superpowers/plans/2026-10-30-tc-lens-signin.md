# TradeCheetah sign-in implementation

Approved scope: implement the remaining host sign-in flow, test it against simulated signed provider responses, retain current accounts/login until cutover, and prepare an Arun handoff. No remote deployment or external messages.

Architecture: Angular creates a browser-only proof and requests a server-generated authorization URL. The server holds short-lived single-use state, nonce and PKCE verifier. The SPA callback posts code/state/browser proof to WordPress, which exchanges code with client_secret_basic and validates RS256 ID tokens with pinned firebase/php-jwt. Only verified issuer+subject selects a subscriber account; email never links accounts. Only the existing Nexus session token returns via POST JSON. Provider tokens are not persisted. Callback query is removed immediately; login is disabled unless explicit server configuration is complete.

- [x] Add failing server end-to-end tests for state/proof/PKCE, signature and claims, identity isolation and disabled configuration.
- [x] Pin maintained JWT verification dependency with license and provenance.
- [x] Implement server start/exchange/settings routes, single-use state cleanup and subject-only account provisioning.
- [x] Implement browser start/callback flow, safe return routing and conditional TradeCheetah sign-in/signup buttons.
- [x] Test signed success, forged/replayed/expired inputs, email collisions, paid access retention and frontend flow.
- [x] Rebuild release artifacts and write exact configuration/callback handoff plus remaining live checks.
