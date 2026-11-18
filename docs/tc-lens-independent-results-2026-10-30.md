# TC Lens local verification and release — 30 October 2026

## Completed

- Layout 1 is the local course lesson default. Layout 0 remains accessible with `layout=0`; production defaults are unchanged.
- Fixed level-specific video selection and kept level/workspace parameters when advancing lessons. The next lesson no longer drops into a nested/default player.
- Added a real connection-plus-bridge app simulation: sign-in gating, serialized finished replies, forged-origin/frame rejection, duplicate replies, busy/unavailable errors, logout, account switching and cross-tab owner changes.
- Corrected the stale course overview contract to cover the level-specific link and fallback used by the current UI.
- Prepared inert server-only OIDC settings/diagnostics, identity mapping key and blank secret configuration template. No login flow, callback route, account migration or provider token storage was enabled.
- Built and archived runtime files only. Per-file and archive SHA256 hashes are in `manifest.json`.

## Verification

- Frontend: 104 unit tests across 24 files; 73 contract checks; all pass.
- Backend: isolated session identity, spoofed ID rejection, invalid tokens and paid-tier preservation pass.
- Actual Save Course: LLM persists at 00:00/00:30; invalid/empty submissions preserve saved data.
- Trade data: multiple stock legs, legacy migration, deletion and database reopen pass.
- Trade editor and course-label checks pass.
- Inert OIDC preflight checks pass (credentials never printed).
- Production build passes with existing initial bundle and Layout Style 4 stylesheet budget warnings.
- Browser confirms normal entry redirects to Layout 1 with level/restart preserved; app/tutor/context video ID 66 agrees; Layout 0 remains available. Localhost still cannot frame the provider app, so no provider login or AI execution is claimed.

## Upload package

`release/tc-lens-2026-10-30/frontend.zip`: compiled production frontend. Extract its CONTENTS into the existing frontend static deployment root (or deploy via the existing frontend host). Keep the host's existing SPA route fallback. Do not upload this to WordPress. Production retains Layout 0 by default; open `/tc-lens-layout-01?courseId=<course>&lessonId=<lesson>` to test Layout 1 remotely.

`release/tc-lens-2026-10-30/tcnexus-lms.zip`: full current plugin runtime, top-level `tcnexus-lms/`. Extract under `wp-content/plugins/` to replace that plugin, or use WordPress's replace-existing plugin upload. It contains this workspace's existing builder edits as well as the TC Lens work. No tests, local fixture HTML, server configuration, database or secret files are included.

Back up the currently deployed frontend and plugin directories first. Deploy the backend before or together with the frontend. Preserve WordPress uploads/database and the host routing configuration. If a release fails, restore both previous directories together; this update does not require database migrations. Verify `/session`, a standard lesson and the Layout 1 route after upload.

## Remaining

See `docs/tc-lens-signin-preparation.md`: actual OIDC client/callback implementation and testing are still needed; the scaffold is not SSO. TradeCheetah must register the final callback and supply the secret. Live authentication, tutor questions, scheduled AI responses and cross-account behavior must be verified on the allowed dev site. No accounts were deleted, no remote deployment occurred, and no message was sent to Arun.

Responsive browser measurements also pass at 1280×720, 1280×500, 1280×360 and 800×500: no document overflow, all panel bottoms inside the viewport, and the tutor composer inside its panel. These tests measure our outer app frame, not the blocked provider app internals.
