# Arun's 29 October setup guide — integration review

Reviewed Diego's pasted email, `C:/Users/Diego/Desktop/tcnexus-setup-guide.md`, and the current WordPress/Angular source. This is an assessment, not authorization to replace authentication, install plugins, delete learner accounts or deploy changes.

## Existing video events

The active `tc-lens-embed-protocol.ts` builder sends `tc-lens-time-update`, the WordPress lesson ID as `videoId`, a plain chapter identifier, a text prompt and explicit read-only `workflow: ask`. `tc-lens-host-bridge.ts` queues requests and waits for matching `finished` acknowledgements. `lesson-player.ts` validates both the app origin and the exact iframe source. These match the updated video-event protocol.

The active code does not read acknowledgement `summary`, so its removal requires no message-format change. The `summary` field in the tutor's lesson JSON is a separate field and is still allowed. Existing stock/options trade context remains JSON serialized inside the text prompt, rather than new top-level message fields. Arun has not explicitly confirmed interpretation of multiple `stockLegs`.

The email says the update is now live. Earlier notes about waiting for his deployment are historical and superseded. This review did not complete live staging sign-in or verify remote AI behavior.

## New implementation work

1. **TradeCheetah learner sign-in.** No OIDC client is implemented in the current source. Learners currently use Nexus email/password or email registration and first-party tokens. Add the authorization-code integration, PKCE where supported, server-side provider-secret handling and proper validation of issuer, audience, signature, state and nonce. Identify accounts by the provider identity (`iss` plus `sub`), never email. Do not request offline access or retain TradeCheetah access/refresh tokens. This does not prohibit a separate Nexus application session, which still needs to work with the Angular API calls.
2. **Resolve the callback hostname.** Angular is served from `dev.tcnexus.tv`; WordPress/API is `api.tcnexus.tv`. A WordPress OIDC plugin's callback would ordinarily be hosted on the WordPress origin unless a proxy/routing arrangement is made. Choose that arrangement before supplying the exact callback URL to Arun. Do not guess a callback or assume the demo's browser-only client is suitable for our server-side integration.
3. **Session identity and sign-out.** The current `/session` endpoint returns only `viewer_tier`. Expose the authenticated WordPress learner ID through the verified Nexus session, not from an email/browser guess. Handle `tc-lens-auth` only from the expected origin and iframe. Track pane ownership, sign the pane out on mismatch or Nexus logout, and clear associated tutor context. Do not trigger provider-wide logout. Account for the separate app-popup mode too.
4. **Gate scheduled delivery on safe authentication.** Current readiness is based on iframe load, and the listener handles only `tc-lens-ack`. Loading is insufficient to establish a safely authenticated pane. Use authenticated pane state/ownership before dispatch so a timed prompt is not lost to `unauthenticated`. Define how waiting cues resume after sign-in without duplicate automatic retries.
5. **Tutor integration.** Add the supplied module script and `<tc-tutor>` to the approved lesson workspace. The newer `tc-lens-layout-01` has a placeholder for the tutor; it is not connected. Ensure the video and tutor share the same actual TradeCheetah iframe. A player embedded in a same-origin video iframe cannot simply send to its own inner panel while the workspace tutor targets the right-hand sibling app pane. Establish one owning integration or a strictly validated relay.
6. **Tutor lesson data and stable chapters.** Render the `tc-lesson` JSON and update the tutor chapter on playback and seeks. Existing lesson IDs are suitable `videoId`s; retain them. Current `cue-N` chapter labels come from dispatch sequence, so they change with playback history/reopening. Introduce deterministic identifiers mapped to saved timeline rows and use the exact same identifiers in messages, tutor attributes and lesson JSON. Map questions, scene context and trade information; add explicit editorial fields if chapter titles, suggested questions, scope or screen targets cannot be derived reliably. Keep identifiers within the 64-character rule. Serialize script-contained JSON safely against HTML `</script>` termination (ordinary JSON string escaping alone is insufficient).
7. **Deployment settings.** The existing iframe creation has no sandbox, as requested. Verify deployed headers and popup behavior: lesson pages must not send `Cross-Origin-Opener-Policy: same-origin`. Only `dev.tcnexus.tv` is documented as allowlisted. Localhost needs Arun's approval/allowlisting before it can serve as a real integration test origin.

## Decisions and questions before authentication cutover

- Confirm the exact callback host/path and have Arun register it. Confirm receipt of the separately supplied client secret through a private channel; never put it in browser code, messages or repository files.
- Confirm how existing Nexus registered/paid access tiers are preserved or mapped. The provided identity scopes do not specify subscription entitlements.
- Confirm whether the OIDC learner-account replacement and the tutor should be delivered together or in stages. The original video-message integration can be tested independently under the earlier supported flow.
- Ask how tutor questions and scheduled prompts coordinate on the same app agent. Our queue serializes our own saved prompts; a second independent sender may still receive `busy`. Do not remove the queue based on the phrase “fire-and-forget”: the guide explicitly still requires waiting for `finished`.
- Tell Arun if prompt content or video IDs change. Also coordinate the deterministic chapter-ID change required for tutor joins.
- The guide requests removing old test learners and disabling learner password/registration at cutover. Those are separate, explicit migration actions; this review does not perform them. Keep admin access working.

## Suggested order

1. Test the current scheduled prompt/acknowledgement flow on the allowlisted staging site now that Arun says it is live.
2. Resolve callback routing, private secret delivery, access-tier mapping and first-party session integration.
3. Implement sign-in plus pane ownership/sign-out and authenticated delivery gating.
4. Add stable chapter mapping, tutor and lesson JSON to the shared workspace.
5. Run the guide's sign-in, sign-up, popup, question, scheduled-event, logout and different-learner tests. Include cue crossing while signed out, two queued cues, tutor/timed-prompt overlap, seeks, lesson switches and mobile popup behavior.
