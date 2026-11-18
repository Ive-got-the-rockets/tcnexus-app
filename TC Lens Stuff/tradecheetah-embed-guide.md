# Integrating TradeCheetah into TC Lens

For the developer building the embedding side.

**There is nothing to install and no script of ours to load.** The whole integration
is `postMessage` into an iframe — the browser gives you everything you need.

---

## 1. Send a message

Frame the app, then post a message straight at it. Nothing to load, nothing to import:

```js
iframe.contentWindow.postMessage({
  type: 'tc-lens-time-update',
  videoId: '123',
  message: 'A long string prompt for AI',
}, 'https://app.tradecheetah.com');
```

Those three fields are the whole contract. The message goes to the AI chatbot and its
answer appears in the panel for the viewer to read.

Fire-and-forget: there is no promise to await, which is the point. A playing video
should never be blocked on a round trip.

### The fields

| Field | Required | What it is |
|---|---|---|
| `type` | **yes** | Always the literal string `'tc-lens-time-update'`. It is how we pick your message out of everything else on the channel. |
| `message` | **yes** | The text sent to the AI — a question, an instruction, whatever the chapter calls for. Empty or missing means the message is ignored. |
| `videoId` | no | Which video the viewer is on. Given to the AI as context, and echoed on every reply so you can correlate. Plain identifier: `[A-Za-z0-9_-]`, up to 64 characters. Can ride on the iframe URL instead (below). |
| `chapter` | no | Same idea, one level finer. Same character rule. Echoed back. |
| `workflow` | no | `'ask'` (default) or `'operate'` — see below. Any other value and the message is ignored. |

The second argument to `postMessage` is the **target origin**, and it must be
`'https://app.tradecheetah.com'` exactly. Never `'*'` — that would broadcast your
message to whatever happens to be in the frame.

`videoId` can instead ride on the iframe URL —
`https://app.tradecheetah.com?videoId=123` — and is then used for every message that
doesn't carry its own. Name the video once when you frame us and you need not repeat
it.

**Why the character rule on `videoId` and `chapter`:** they reach the AI, but unlike
`message` they are not shown on the approval screen, so a value that passed through
unchecked would be text the viewer authorises without seeing it. Anything that
doesn't match is dropped — the message still runs, just without that label. If your
ids carry punctuation, slugify them first.

### What comes back

Replies arrive as ordinary messages on the same channel:

```js
window.addEventListener('message', (event) => {
  if (event.origin !== 'https://app.tradecheetah.com') return;
  if (event.data?.type !== 'tc-lens-ack') return;

  const { videoId, chapter, state, summary, reason } = event.data;
});
```

| Field | What it is |
|---|---|
| `type` | Always `'tc-lens-ack'`. |
| `state` | `running` — accepted and started. `finished` — done. `rejected` — the viewer declined an `operate` request. `error` — something went wrong. |
| `videoId` / `chapter` | Echoed back from your message, so you can match a reply to what sent it. |
| `summary` | On `finished` for an `operate` request: the AI's own account of what it did. Treat it as a claim, not a receipt. |
| `reason` | On `rejected` and `error`: a sentence you can log or show. |

Always check `event.origin` before trusting a message, as above.

**One message at a time.** A second arriving while the first is still running comes
back as `error` with a busy reason. If your timeline can fire two close together,
queue them and wait for `finished`.

### `workflow` — which AI handles it

Omit it and you get `ask`, which is the one that cannot change anything.

| `workflow` | What happens | Approval? | Roughly |
|---|---|---|---|
| `ask` *(default)* | Your `message` goes to the **chatbot**. Its answer appears in the panel for the viewer to read. | **No** | ~10s |
| `operate` | Your `message` goes to the **AI that drives the app** — it clicks and types as a person would. | **Yes** | ~40s |

`ask` needs no approval because it only answers; its tools are allowlisted to reads.
`operate` acts on the viewer's account, so they see your exact words and press a
button first. For a chapter that just explains something, use the default and the
tour never stops to ask permission.

### We do not track playback time

Send a resolved event, not a clock. A message carrying only `currentTime` is ignored,
and a `currentTime` alongside a `message` is ignored too.

The timestamp→event table lives in your CMS, and whether an event has already fired,
what a scrub backwards or a replay means — those are questions about player state,
which you hold. So resolve the time your side and send the event. We stay stateless
about the video: no timeline, no polling, no calls back to your API.

---

## 2. When something goes wrong

Failures come back as an ack with `state: 'error'` (or `'rejected'`) and a `reason`
you can show or log. The ones you are likely to meet:

| Cause | What happened |
|---|---|
| busy | A message is already running. Wait for `finished` before sending the next. |
| unauthenticated | Nobody is signed in, so there is no one to answer for. See §3. |
| rejected | The viewer declined an `operate` request. |
| agent_unavailable | The AI is switched off in that environment, or did not answer. |

A message we cannot understand at all — wrong `type`, no `message`, an unknown
`workflow` — is **ignored silently**, with no ack. That is deliberate: lots of
unrelated traffic crosses the `message` channel, and answering it would be noise.

---

## 3. The sign-in catch

Your page and the app are on **different domains**, so the browser gives the framed
app its own separate storage. A user signed into TradeCheetah in another tab is **not
signed in inside your frame.** They sign in again, in the frame, the first time.

Two consequences to design around:

- On Safari that framed session lapses after about a week.
- Password managers often don't autofill inside a cross-origin iframe.

A popup-based sign-in that solves both is planned on our side. Until it ships, expect
messages sent before anyone signs in to come back as an error.

---

## 4. Try it before you build

`embed-test-client.html` is attached alongside this guide — one HTML file, no
dependencies. Open it in a browser and it frames the app, sends exactly the message
above, and logs every message in both directions. Each section explains what it is
for.

It points at `https://app.tradecheetah.com`.
