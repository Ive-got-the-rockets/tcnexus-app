# TC Nexus → Arun: TC Lens integration handoff

Date: 30 October 2026. Host implementation is complete locally and tested against signed simulated provider responses; no live TradeCheetah sign-in has been attempted.

## Please configure/confirm

1. Register this exact redirect URI for client `tradecheetah-nexus`:
   `https://dev.tcnexus.tv/tc-auth/callback`
2. Supply the confidential client secret privately to Diego. It will stay on the WordPress server.
3. Confirm the existing dev origin remains allowed to embed `https://app.tradecheetah.com` and run an end-to-end test with Diego after deployment.

No special WordPress authentication plugin callback is used: this is the Nexus SPA callback, followed by a server-side authorization-code exchange. Public issuer is `https://api.tradecheetah.com/_allauth`; discovery/endpoints, client_secret_basic and RS256 match the published metadata. Scopes are `openid profile email`, S256 PKCE enabled. No offline access, provider logout, forced login or provider-token retention. Accounts map by verified issuer+subject, never email.

## Lesson integration

- Layout 0: existing regular course player.
- Layout 1: video above tutor, TradeCheetah app on the right. Local course links use Layout 1; production retains Layout 0 by default. For staging Layout 1 use `/tc-lens-layout-01?courseId=<course ID>&lessonId=<lesson ID>`.
- `videoId` is the WordPress lesson ID, used consistently by app URL, tutor and JSON lesson context. Lesson/video IDs are unchanged.
- Chapters now derive from saved event IDs (`chapter-<event ID>` for ordinary IDs, a stable sanitized/hash form for unusual IDs), rather than dispatch sequence. The same ID joins tutor chapter context and scheduled messages.
- Timed LLM/trade cues use `tc-lens-time-update`, `workflow: ask`, exact app target origin, serialized until `finished`. No AI summary or response contents are consumed.
- Trade data including repeatable stockLegs/options remains JSON text inside `message`, not a new top-level envelope property.
- App authentication and acknowledgements require exact origin AND exact iframe source. Pane owner is tied to the server-verified Nexus user ID; logout/account changes sign the pane out and discard old queued cues.
- The supplied tutor module uses the same right-hand app iframe and `#tc-lesson` JSON. The separate app popup has sign-out protection but scheduled prompts remain in the embedded experience.

Examples: `TC Lens Stuff/stock-message-example.json`, `stock-trade-context-example.json`, `tutor-lesson-example.json`.

## Joint staging acceptance

Verify Nexus provider login and return to the chosen lesson; separate pane popup sign-in; two timed prompts and final acknowledgements; a tutor question before/after a seek; competing tutor/scheduled prompts (`busy`); next-lesson IDs; Nexus logout and a different learner in this/another tab. Verify no previous learner content can be used after switching.

Localhost framing refusal is expected. Current password login/admin access and existing accounts remain intact. Migration of old paid users to new issuer/subject identities needs an agreed policy before disabling learner password registration/login. No automatic email-based migration or account deletion occurs.
