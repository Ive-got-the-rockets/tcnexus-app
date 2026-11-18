# TC Lens host integration

## Layout names

As agreed on 29 October 2026, **TC Lens Layout 0** is the currently working TC Lens integration in the regular course lesson player. **TC Lens Layout 1** (also written Layout 01) is the separate workspace at `/tc-lens-layout-01`, with video above the tutor and the app pane on the right. This naming does not change routes or player behavior.

The active player follows `TC Lens Stuff/tcnexus-setup-guide-2026-10-29.md` using direct iframe postMessage. No SDK is required for scheduled AI prompts. The app URL is https://app.tradecheetah.com with the WordPress lesson ID in videoId. The supplied tutor module is used in TC Lens Layout 01.

## Outgoing prompt

```json
{
  "type": "tc-lens-time-update",
  "videoId": "35",
  "chapter": "chapter-event-1",
  "message": "Explain this trade and its risks.\n\nTrade context: ...",
  "workflow": "ask"
}
```

The host resolves CMS timestamps; the app does not track the video clock. Both LLM and trade cues use read-only ask. Structured scene, learning-level and trade fields become text in message. Existing free-text prompts are preserved. No unsupported session, seek, state-sync or trade-data messages are sent. The optional operate mode and navigation SDK are not enabled by this integration.

## Trade editor handoff note for Arun (2026-10-22)

Diego requested that we retain this explanation for a later handoff to Arun. The approved trade editor has a manual ticker, shares, Stock/Crypto (Stock default), underlying price, and repeatable Call/Put option rows with action, contracts, strike, expiry and premium. Styling, chevrons and the custom calendar do not change delivery or date storage.

- Ticker maps to `data.underlying`; Stock/Crypto to `data.assetType` (`stock` or `crypto`).
- Shares map to `data.quantity`; underlying price maps to `data.entryPrice`.
- Options map to `data.legs[]`: `side` (`call`/`put`), `action` (`buy_to_open`, `sell_to_open`, `buy_to_close`, `sell_to_close`), `quantity` (contracts), `strike`, `expiration` (`YYYY-MM-DD`), and `entryPrice` (premium).
- Lesson assumptions map to `data.assumptions`. Older strategy, strikes and top-level expiration context is retained for existing lessons.
- These are the editor's structured trade fields. On the active wire path they are JSON-stringified inside the **text `message`**, after `Trade context:`. They are **not** new top-level postMessage fields or a separate structured trade event.
- The envelope remains `{ type: 'tc-lens-time-update', videoId: '<lesson ID>', chapter: '<unique cue label>', message: '<prompt and trade context>', workflow: 'ask' }`, sent directly to the TradeCheetah iframe with `postMessage`.
- Local row behavior and PHP form round-trip checks pass. Live interpretation of asset type, explicit open/close actions and premiums by Arun's app still needs an end-to-end check; do not claim it is confirmed.

## Replies and delivery details

### Repeatable Stock editor update (2026-10-22)

The approved follow-up starts with Stock selected, an empty ticker and no stock/options rows. A format-valid stock ticker enables the first-row and repeating add buttons. This is syntax validation only, not confirmation that an asset exists. Each section's repeat button follows its final card and disappears when empty. Crypto creation is deferred; existing saved data remains retained.

`data.stockLegs` is now an array of `{ quantity, entryPrice }` objects, one per stock row. `data.legs` remains the option-leg array with explicit side and open/close action, contracts, strike, expiry and premium. For compatibility, top-level `quantity` and `entryPrice` mirror only the first stock leg, not a total. Consumers must use `stockLegs` to interpret multiple stock rows. Legacy lessons with only the top-level values migrate to one stock row. Explicitly deleting all stock rows clears those mirrors so deleted rows do not reappear.

The envelope and prompt conversion are unchanged: the trade data, including `stockLegs`, is serialized inside the `message` string after `Trade context:`. `TC Lens Stuff/stock-message-example.json` contains an envelope generated with the production builder; `stock-trade-context-example.json` is its readable inner trade context. No separate `data` property is sent on the envelope. Arun still needs to confirm live interpretation of multiple stock legs.

Local verification covers UI creation/removal, ticker gating, independent field names and values, expiry calendar behavior, real WordPress metadata save/reopen on an isolated temporary lesson, legacy migration and delete-all persistence, and a frontend test verifying that all stock and option rows survive the actual outgoing prompt builder. This does not prove remote AI behavior or replace visual browser verification in a signed-in editor.

### Reply protocol

Only trust messages with the exact app origin and the embedded frame as source. Replies have type tc-lens-ack, echoed videoId/chapter and state running, finished, rejected or error. The host sends one prompt, waits through running, and releases the next only after finished. Rejected/error replies clear queued work, stop further automatic delivery and show reason in the panel. Close and reopen the panel after resolving a failure to resume future cues.

The chapter is a deterministic identifier for the saved timeline event, shared with the tutor's lesson JSON; it is not a timestamp. Handled events are not replayed by closing/reopening the pane. Invalid or unrelated replies are ignored. A 90-second missing reply shows a connection/sign-in message and leaves the queue blocked, because the remote request could still be running. A subsequent matching completion can resume it. Never retry an action based only on elapsed time. An explicit `unauthenticated` error holds the unexecuted request until authenticated state returns; other errors still stop the queue.

## Player lifecycle

As of 2026-10-24, forward playback automatically opens the embedded TC Lens panel when it crosses a scheduled LLM or trade cue. The scheduler tracks cues while the panel is closed and handles each cue once per lesson load. Closing manually leaves the panel closed until another unhandled cue is reached. Rewinding does not repeatedly reopen handled cues. Seeking updates the scheduler baseline without opening skipped cues, and a restored playback position skips historical cues. If a separate TC Lens popup is already open, automatic opening does not also open the embedded panel.

Automatic opening passes the crossed playback interval into the existing bridge so an LLM cue is not lost when the timeupdate lands just after its timestamp. Delivery still waits for iframe load and follows the acknowledgement queue. This does not bypass TradeCheetah sign-in or origin allowlisting. The change requires deploying the frontend build; uploading the WordPress plugin alone does not enable it.

Delivery now requires both iframe load and authenticated pane ownership. `tc-lens-auth` is checked against the exact app origin and frame source. The authenticated WordPress user ID comes from the validated Nexus session API, not email or a browser-stored identity. Pane ownership follows Arun's `tcPaneOwner` policy. Nexus logout/account changes and another tab changing the learner invalidate the pane and drop old queued requests. The separate app window also receives the ownership/sign-out protection.

Opening at a timestamp sends cues at exactly that timestamp and active trade cues. Ordinary forward playback sends newly crossed cues in timestamp order, once per lesson load. Seeking clears unsent queued work and does not replay old LLM answers; an unsent active trade cue at the destination can be sent. Closing drops queued work but does not cancel a remote request. Reopening waits for an in-flight request without replaying handled cues. Switching lessons disposes the bridge and loads the new iframe URL.

## Tutor workspace (29 October host update)

`/tc-lens-layout-01` defaults to course 55, lesson 66; optional positive numeric `courseId` and `lessonId` query parameters select another saved lesson. The video loads with `tcLensHost=workspace` and relays only ready/time/seek messages to its same-origin parent. The parent accepts the exact embedded video's source, expected origin and matching lesson ID, and owns the one TradeCheetah app iframe. The nested player does not create a duplicate TC Lens pane.

The workspace renders `<tc-tutor>`, loads the official `/lens/v1/tutor.js` module, and supplies a DOM-created `application/json` lesson block. Tutor `video-id`, app `videoId` and lesson JSON `videoId` agree. Saved timeline events map to deterministic chapter IDs in both the tutor and outgoing prompts, including playback and seeks. JSON is assigned with `textContent`, avoiding script-tag/HTML injection through authored content. The initial `intro` chapter provides general lesson context before a scheduled cue.

The normal standalone player's existing panel is retained with authentication-gated prompts. The separate-window mode currently remains an app view with sign-out protection; scheduled cue delivery and tutor chat use the embedded pane/workspace, not that separate app window.

## Live prerequisites

Arun's 29 October email confirms his update is live, superseding the earlier deployment wait. Only https://dev.tcnexus.tv is documented as allowlisted; localhost and other domains require him to add their origins. The local tutor module renders, but the app refuses localhost framing. The guide defines `tc-lens-auth` for authentication state; it does not define cancellation or a general listener-ready handshake. Live pane sign-in, account switching, provider sign-in and tutor/scheduled-prompt contention still require staging tests.

OIDC account replacement is not implemented in this host update. It still needs the separately supplied server-only client secret, an agreed callback across the dev/frontend and api/WordPress hosts, provider-subject account mapping and an agreed registered/paid entitlement mapping. Existing Nexus logins/accounts and admin access are retained. No test learner accounts have been deleted.

Historical structured protocol helpers remain in the source, but are not used by the active host bridge.

### Local default (29 October 2026)

Local development course lesson links now open Layout 1 automatically, carrying the selected course/lesson, level and restart settings. The embedded video bypasses that redirect with `tcLensHost=workspace` to avoid nested workspaces. Add `layout=0` to a regular course lesson URL to open Layout 0 explicitly. Production builds retain the regular player default; this change is local only.

Validation: two routing tests, five workspace contracts and the production build pass. Browser verification of `/courses/55/lessons/66` confirmed redirection to Layout 1 and a single embedded regular player.

## Sign-in implementation (30 October)

The earlier inert sign-in preparation is superseded by the implemented, explicitly disabled-by-default code flow. Exact callback: `https://dev.tcnexus.tv/tc-auth/callback`. Angular receives the temporary code and exchanges it server-side through `/tcnexus/v1/tc-auth/exchange`; no backend proxy callback is required. See `docs/tc-lens-signin-preparation.md` for configuration and `docs/tc-lens-arun-handoff-2026-10-30.md` for Arun's handoff. No live provider success or learner-account cutover is claimed.

## Layout 1 live default (30 October)

Normal production lesson links now open Layout 1 as well as local links. The `tcLensHost=workspace` embed bypass avoids recursive workspaces; `layout=0` still opens the regular Layout 0 player. This supersedes the earlier notes saying Layout 1 was local-only. Production API course/lesson IDs differ from local defaults: verified live example `/courses/6/lessons/16` opens the Mastering Delta workspace.
