# TC Lens 29 October host update — deployment and pending setup

Superseded by the implemented sign-in release: `release/tc-lens-signin-2026-10-30/README.md`. Use that full frontend/plugin package and handoff; the single-file upload instructions below describe the earlier host-only update.

## Files

Backend: replace `wp-content/plugins/tcnexus-lms/includes/class-tcnexus-rest-api.php`. Its authenticated session, login and access responses now include the verified WordPress user ID; anonymous/invalid token sessions expose no user ID. Existing registered/paid tiers remain intact. Deploy this before or together with the frontend: the new pane policy fails closed when an old backend cannot supply verified identity.

Frontend: deploy a freshly built production `frontend/dist/frontend/browser/` directory as a unit through the existing frontend deployment process. Source includes the identity handling in core services; stable lesson/chapter helpers; pane ownership/connection helpers; the authentication-gated host bridge; playback relay in `lesson-player.ts`; and the connected `tc-lens-layout-01` component. Source TypeScript files are not direct browser uploads.

No deployment, account migration, OIDC plugin installation or remote messages to Arun were performed by this update. Unrelated workspace changes were preserved. Production bundles also contain those existing frontend changes, so review the wider workspace before a release.

## Live staging checklist

- Confirm `dev.tcnexus.tv` lesson responses do not set `Cross-Origin-Opener-Policy: same-origin`; retain iframe popup capability and no sandbox.
- Verify `/session` supplies the correct user ID for a valid Nexus session and no ID for signed-out users.
- Load the standard lesson player and the Layout 01 workspace. Check only one relevant embedded TC app pane exists in the workspace and that all video/chapter IDs agree.
- Sign in to Nexus with the existing flow, then use the pane's sign-in button. Confirm queued cues wait and release only after safe authentication; send two cues and confirm serial acknowledgements.
- Verify logout and another learner, including another browser tab, sign the old pane out and clear tutor context before further prompts.
- Verify the separate app window signs out on Nexus identity changes; scheduled prompts remain tied to the embedded experience.
- Ask the tutor a lesson question and verify context changes after a seek. Try a tutor question around a scheduled cue to test the shared agent's `busy` behavior.
- Check popup sign-in and layout on mobile. Localhost framing refusal is expected until Arun allowlists the local origin.

## Still needs configuration/agreement

1. The OIDC callback host/path: Angular lives on `dev.tcnexus.tv`, WordPress on `api.tcnexus.tv`.
2. The `tradecheetah-nexus` client secret, configured privately on the server.
3. Provider subject (`iss` + `sub`) user mapping; no email matching, no provider offline-token storage, and no provider-wide logout.
4. The migration and registered/paid-access policy. Disable old learner login/registration and remove disposable accounts only at an explicitly approved cutover.

Host chapter IDs now derive from saved event IDs rather than dispatch sequence. Notify Arun of this and give him the updated context example before the staging test. Lesson/video IDs have not been intentionally changed.

## Local validation

- Unit tests: 95 passing across 21 files, including identity changes, pane ownership, authentication gating, chapter mapping and playback message validation.
- Focused TC Lens/build contracts: 9 passing.
- WordPress identity test: passing, including invalid tokens, spoofed user IDs, login identity and paid-tier preservation.
- Production frontend build: passing, with existing bundle/style budget warnings.
- Wider contracts: 63 passing; one existing course-detail assertion still expects the older overview-link template. That unrelated template was not changed in this update.
- Browser: the real tutor module renders, lesson/app/context IDs match, and the embedded video has no duplicate app pane. The external app refuses localhost framing, so provider sign-in, AI responses and live cross-account isolation remain staging checks.

Local preview: `C:/Users/Diego/.codex/visualizations/2026/10/20/01a1585c-ec10-7600-afdd-ed573297cddf/tc-lens-tutor-local.jpg`.
