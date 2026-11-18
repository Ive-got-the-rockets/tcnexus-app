# Independent TC Lens completion plan

**Goal:** Finish local integration verification and prepare a reviewable release without provider credentials or account cutover.

**Architecture:** Retain current Nexus authentication and exact-origin pane policy. Exercise the real connection and prompt bridge together with an in-process simulated app; never allow a test origin in production. Prepare server-only OIDC configuration and mapping policy without enabling an unverified login flow.

- [x] Run frontend suites and WordPress save/identity checks; investigate failures.
- [x] Add connection-plus-bridge simulation covering serial replies, untrusted sources, errors, logout and account switching.
- [x] Prepare disabled server-side sign-in configuration validation and an exact callback/deployment decision record; retain existing accounts.
- [x] Browser-check local course entry, Layout 0 fallback, tutor resizing and lesson context.
- [x] Build and package only runtime frontend/plugin files; generate checksums and upload/rollback instructions.
- [x] Record verified results and external dependencies separately; do not deploy remotely or communicate with Arun.
