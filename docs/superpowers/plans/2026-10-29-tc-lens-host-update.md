# TC Lens host update for Arun's 29 October guide

Authorized scope: implement the host-side changes that do not require the OIDC client secret or an agreed callback. Preserve learner accounts, current access tiers and the existing authentication flow until a separate cutover.

- [x] Add deterministic chapter mapping and safe tutor lesson data, with regression tests.
- [x] Expose authenticated WordPress user ID through the verified Nexus session; never derive identity from email.
- [x] Implement source/origin-checked pane ownership, sign-out on logout/account changes and authentication-gated scheduled delivery.
- [x] Integrate the supplied tutor into Layout 01, with the video and tutor sharing the right-hand app iframe and matching lesson IDs.
- [x] Test account isolation, queued prompts across sign-in, chapter/seek synchronization, form-independent API identity and frontend build/contracts.
- [x] Document deployment files, remaining OIDC/callback decisions and live staging checks. Do not deploy or delete accounts.

Design: pure helpers own chapter mapping and ownership decisions; the existing host bridge owns serialized prompts; Angular components own DOM/iframe lifecycles. The same-origin embedded video relays playback to its explicitly selected workspace parent, which validates origin, source and lesson before controlling the one TradeCheetah pane. The tutor reads a DOM-created JSON script and uses that pane's selector. The existing standalone player retains its own pane with the same authentication policy.
