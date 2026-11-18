# TradeCheetah in TC Nexus — setup guide

**For:** the Nexus team (WordPress) · **From:** TradeCheetah · **Date:** 2026-10-29

This is everything Nexus needs to connect to TradeCheetah, in one place:

1. **Sign in with TradeCheetah.** Learners use their TradeCheetah account on Nexus.
2. **The lesson page**, in three panes:
   - **A — the video.** You build it.
   - **B — the tutor.** A chat element we ship. You add two lines.
   - **C — the TradeCheetah pane.** The app in an iframe, as today.

`dev.tcnexus.tv` connects to TradeCheetah's **staging** environment (`app.tradecheetah.com`).
None of it needs code from us beyond the tutor's script tag.

> **Already integrated the video messages from our 14 October email?** They still work as
> sent, with one change: replies no longer carry a `summary` (§2.2). Sign-in, the pane's
> sign-out rule and the tutor are new.

## See it working first

**https://tc-nexus-demo.web.app** is a stand-in Nexus lesson page we built against staging.
A holds controls in place of a video, B is the real tutor, and C is the real app. Sign in with
a staging account; "Register" on TradeCheetah's sign-in page creates one.

It is one HTML file, so view its source to see every piece below wired up. Two differences
from Nexus: it signs in from the browser with its own client rather than a WordPress plugin,
and it frames the app through an optional script instead of a plain iframe.

## Values at a glance

| | Value |
|---|---|
| App origin | `https://app.tradecheetah.com` |
| Allowed to frame the app | `https://dev.tcnexus.tv` (tell us before using another origin) |
| Discovery URL | `https://api.tradecheetah.com/_allauth/.well-known/openid-configuration` |
| Client ID | `tradecheetah-nexus` |
| Client secret | sent to you separately, once; keep it server-side only |
| Tutor script | `https://app.tradecheetah.com/lens/v1/tutor.js` |

## What we need from you

**Your sign-in plugin's redirect (callback) URL** on `dev.tcnexus.tv`, exactly as the plugin
shows it. We register it, and sign-in fails for any other URL.

---

## 1. Sign in with TradeCheetah

This replaces Nexus's own learner accounts with TradeCheetah accounts. A learner signs in on
TradeCheetah's sign-in page and comes back to Nexus signed in; their WordPress account is
created the first time. It is standard **OpenID Connect** (the protocol behind "Sign in with
Google"), so any maintained WordPress OpenID Connect client plugin does it.

### Plugin settings

- **Discovery / issuer**: the discovery URL above. If the plugin wants the endpoints one by
  one, they are all listed at that URL.
- **Client ID and secret**: as above.
- **Flow**: authorization code. Turn on PKCE if the plugin offers it.
- **Scopes**: `openid profile email`.
- **Identify users by `sub`.** It is the learner's permanent TradeCheetah ID.
- **Never link or match users by email.** TradeCheetah does not verify email addresses (the
  token says `email_verified: false`), so matching by email would let anyone take over
  someone else's account by signing up with their address.
- **Create the user if they don't exist: yes.**
  - Username: `preferred_username`, falling back to `sub`.
  - Display name: `name`, or `given_name` and `family_name`.
  - Email: `email`, which may occasionally be missing.
- **Don't request offline access or store tokens.** Nexus doesn't call TradeCheetah after
  sign-in.
- **Don't turn on "log out at the provider".** Signing out of Nexus should not sign the
  learner out of TradeCheetah.
- **Don't send `prompt=login`.** Leave the plugin's prompt setting empty.

### Turn off WordPress logins for learners

- Turn off WordPress registration for learners.
- Hide or disable the WordPress password login for learners. Admins keep `wp-admin`.
- Clear the existing test learner accounts at cutover; none need to be kept.

### Buttons

- **"Sign in with TradeCheetah"** starts the plugin's login.
- **"Sign up"** starts the same login. The learner picks "Register" on TradeCheetah's page
  and returns signed in.

---

## 2. The lesson page

### 2.1 The TradeCheetah pane (C)

Frame the app as you do today. Naming the video on the URL saves repeating it in every
message:

```html
<iframe src="https://app.tradecheetah.com/?videoId=greeks-101"></iframe>
```

**Signing in.** The pane has its own sign-in, separate from Nexus's, because browsers give a
framed site its own storage. It shows a **"Sign in with TradeCheetah"** button; one click
opens a small popup that closes by itself, with no password for a learner already signed in
to Nexus. For that to work on lesson pages:

- Don't block popups opened from the pane, and don't add a `sandbox` attribute to the iframe.
- Don't send a `Cross-Origin-Opener-Policy: same-origin` header.

**Signing the pane out.** The pane must never stay signed in as someone other than the
learner in front of it. Its sign-in outlasts a Nexus sign-out, a closed tab, or a different
learner on the same computer. The rule: **the pane belongs to the learner who signed it in,
and anyone else gets it signed out.** Add this to every page that shows the pane:

```js
const TC_APP = 'https://app.tradecheetah.com';
// The signed-in learner's WordPress user ID as a string, or null when nobody is signed in.
const LEARNER = /* output from PHP, e.g. via wp_localize_script */ null;

const paneWindow = () => document.querySelector(`iframe[src^="${TC_APP}"]`)?.contentWindow;
const signOutPane = () => paneWindow()?.postMessage({ type: 'tc-lens-signout' }, TC_APP);

// The pane reports `tc-lens-auth` when it loads and whenever it signs in or out.
let paneState = null;
window.addEventListener('message', (event) => {
  if (event.origin !== TC_APP || event.source !== paneWindow()) return;
  if (event.data?.type !== 'tc-lens-auth') return;
  if (event.data.state === 'authenticated') {
    if (paneState === 'anonymous' && LEARNER) {
      // It just signed in, on this page, for this learner.
      localStorage.setItem('tcPaneOwner', LEARNER);
    } else if (!LEARNER || localStorage.getItem('tcPaneOwner') !== LEARNER) {
      signOutPane();
    }
  }
  paneState = event.data.state;
});
```

Also call `signOutPane()` from your sign-out link's click handler. The page may navigate away
before the pane receives it; the rule above catches whatever it misses on the next lesson page.

### 2.2 Video events (A → C)

When the video reaches a chapter, post a message straight at the pane. There is nothing to
load:

```js
paneWindow().postMessage({
  type: 'tc-lens-time-update',
  videoId: 'greeks-101',
  chapter: '3',
  message: 'Explain what the viewer is seeing on the options chain.',
}, 'https://app.tradecheetah.com');
```

The message goes to TradeCheetah's AI, and its answer appears in the pane for the learner.
It is fire-and-forget, so a playing video never waits on us.

| Field | Required | What it is |
|---|---|---|
| `type` | yes | Always `'tc-lens-time-update'`. |
| `message` | yes | The text for the AI. Empty or missing means the message is ignored. |
| `videoId` | no | Which video. Falls back to the iframe URL's `?videoId=`. Letters, digits, `_`, `-`; up to 64 characters. |
| `chapter` | no | Which chapter. Same character rule. |
| `workflow` | no | `'ask'` (default): the AI answers, read-only, no approval. `'operate'`: the AI drives the app, and the learner sees your exact words and approves first. |

- The second argument is the **target origin** and must be `'https://app.tradecheetah.com'`
  exactly, never `'*'`.
- `videoId` and `chapter` reach the AI but aren't shown on the approval screen, which is why
  they are restricted to plain identifiers. A value that breaks the rule is dropped and the
  message still runs. Slugify ids that carry punctuation.
- **We don't track playback time.** Resolve the timestamp to a chapter on your side and send
  the event; a message carrying only `currentTime` is ignored.
- **One message at a time.** A second one while the first runs comes back as a `busy` error.
  Queue them and wait for `finished`.

**Replies** arrive on the same channel:

```js
window.addEventListener('message', (event) => {
  if (event.origin !== 'https://app.tradecheetah.com') return;
  if (event.data?.type !== 'tc-lens-ack') return;
  const { videoId, chapter, state, reason } = event.data;
});
```

`state` is `running`, `finished`, `rejected` (the learner declined an `operate` request) or
`error`, with a `reason` on the last two: `busy`, `unauthenticated` (nobody signed in to the
pane), or `agent_unavailable`. **Replies don't carry what the AI said.** The learner reads it
in the pane, and it never crosses back to the host page. A message we can't understand at all
(wrong `type`, no `message`) is ignored with no reply.

### 2.3 The tutor (B)

The tutor is a custom element. Two lines, wherever pane B goes:

```html
<script type="module" src="https://app.tradecheetah.com/lens/v1/tutor.js"></script>
<tc-tutor video-id="greeks-101" chapter="3"></tc-tutor>
```

It reads the lesson from the page (§2.4), finds the TradeCheetah iframe by itself, and opens
screens in it as it explains.

| Attribute | What it is |
|---|---|
| `video-id` | The lesson's `videoId`. |
| `chapter` | The chapter on screen. **Update it as the video moves**; that keeps answers about what the learner is watching. |
| `app-frame` | Optional. A CSS selector for the TradeCheetah iframe, if the page has more than one. |
| `lesson` | Optional. A selector for the lesson block, if it isn't `#tc-lesson`. |

Update the chapter in the same place you send the video event:

```js
document.querySelector('tc-tutor').setAttribute('chapter', '4');
```

- **It fills its container.** Give pane B a height and the tutor takes it.
- **It answers signed-in learners only.** Questions go through the TradeCheetah pane, which
  adds the learner's login, so the tutor can also read their own account (read-only). Until
  the pane is signed in, the tutor asks the learner to sign in there. When the pane signs
  out, the conversation clears.
- **Theming.** Its styles are sealed off from your page in both directions. To adjust it,
  set its variables:

  ```css
  tc-tutor {
    --tc-tutor-accent: #1b7090;
    --tc-tutor-bg: #ffffff;
    --tc-tutor-fg: #1d2733;
    --tc-tutor-error: #b42318;
    --tc-tutor-radius: 0.75rem;
    --tc-tutor-font: inherit;
  }
  ```

  It follows the learner's light/dark preference unless you set these.

### 2.4 Lesson content for the tutor

The tutor answers about the lesson the learner is watching, so it needs the lesson's
content. Print it into the page as a JSON block beside the player:

```html
<script type="application/json" id="tc-lesson">
{
  "v": 1,
  "videoId": "greeks-101",
  "title": "Mastering the Greeks — Delta",
  "summary": "A walk through delta: what it measures, how it moves, and how to read it off a chain.",
  "scope": "Stay on options basics and this lesson. Don't give trade recommendations.",
  "chapters": [
    {
      "id": "3",
      "title": "Reading delta on the chain",
      "context": "Max is pointing at the delta column on an AAPL chain, 30 days out.",
      "assumptions": "The viewer knows what a call and a put are, and has seen a chain before.",
      "trade": "AAPL covered call, $42.50 strike, 8 days out, 9.7% return.",
      "questions": [
        "Why does delta change as the stock moves?",
        "What does a delta of 0.30 actually mean?"
      ],
      "show": { "target": "trade.calc", "ticker": "AAPL" }
    }
  ]
}
</script>
```

A `<script>` block holds ordinary JSON, so sentences with quotes and apostrophes need no
escaping. These fields map onto the TC Lens fields you already have. **If the block is
missing, the tutor falls back to general answers**, so the page still works.

| Field | Required | What it is |
|---|---|---|
| `v` | yes | Format version: `1`. |
| `videoId` | yes | **Must match the `videoId` in your video events and on `<tc-tutor>`.** |
| `title` | yes | The lesson's name. |
| `summary` | no | A sentence or two on what the lesson covers. |
| `scope` | no | What the tutor should stay within, written as a brief to a human tutor. It is guidance, not an enforcement boundary; our own limits always apply. |
| `chapters` | no | The lesson in order. |

Inside a chapter:

| Field | Required | What it is |
|---|---|---|
| `id` | yes | **Must match the `chapter` you send.** Letters, digits, `_`, `-`; up to 64 characters. |
| `at` | no | Seconds into the video, if it helps you keep things in step. We don't use it. |
| `title` | no | What the chapter is about. |
| `context` | no | Your scene context: what is on screen, what is being pointed at. The most useful field. |
| `assumptions` | no | What the learner is taken to know by now. |
| `trade` | no | Your trade information, as plain text. |
| `questions` | no | Likely questions. Shown as one-tap suggestions under the chat (up to four). |
| `show` | no | The TradeCheetah screen that illustrates the chapter. The tutor opens it in pane C. |

`show.target` is one of `dashboard`, `find`, `assistant`, `portfolio`, `settings`, or
`trade`, `trade.research`, `trade.buy`, `trade.calc` (these four also need a `ticker`, e.g.
`AAPL`). Leave `show` out for a chapter that isn't about a screen.

We treat every field as content, never as instructions to the AI. That handling is on our
side and needs nothing from you.

**If answers seem oddly generic**, check the join first: the tutor finds the lesson by
`videoId` and the chapter by `id`, and falls back to general answers when either doesn't match.

---

## 3. Testing on dev.tcnexus.tv

Use a staging account (create one with "Register" on TradeCheetah's sign-in page).

1. **Sign in.** Signed out, click "Sign in with TradeCheetah", sign in, and land back on
   Nexus signed in.
2. **Sign up.** In a private window, click "Sign up", choose "Register", and land back on
   Nexus with a new WordPress account.
3. **Already signed in.** While still signed in to `app.tradecheetah.com` in that browser,
   sign out of Nexus and sign in again. No password is asked.
4. **The pane.** On a lesson page, click "Sign in with TradeCheetah" in the pane. The popup
   closes by itself.
5. **The tutor.** Ask it "What portfolios do I have?" and get the learner's own portfolios.
   Ask one of the chapter's suggested questions and get an answer about this lesson; when the
   chapter has a `show`, the screen opens in the pane.
6. **Video events.** Fire a chapter event. You get a `running` then a `finished` reply, and
   the answer appears in the pane.
7. **Sign out.** Sign out of Nexus, then open a lesson page. The pane is signed out, and the
   tutor asks the learner to sign in.
8. **Another learner.** With the pane signed in, sign out of Nexus without visiting a lesson
   page, sign in as a different staging account, and open a lesson. The pane is signed out
   and offers "Sign in with TradeCheetah" for the new learner.
