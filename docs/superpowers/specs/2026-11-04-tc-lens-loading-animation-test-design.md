# TC Lens Loading Animation Test Design

## Goal

Create a standalone local demonstration proving that the TC Lens right-dock entrance animation can begin immediately while its iframe is still loading. Do not modify the existing lesson player.

## Interaction

- The page begins as a normal video player with a TradeCheetah control.
- Clicking TradeCheetah or the simulated backend-cue control calls the same open action.
- The video contracts, the right panel slides in, and the lower workspace rises immediately.
- A branded loading layer remains visible while a deliberately delayed local iframe loads.
- The loading layer fades out only after the iframe `load` event.
- Closing restores the original player geometry and permits another test.

## Isolation

The test is a static page under `frontend/public/tc-lens-animation-test/`. It uses no production player code, routes, services, or backend data. Its delayed iframe content is also local.

## Accessibility and Motion

Controls use native buttons and expose expanded state. The status layer announces loading and readiness. Reduced-motion users receive immediate layout state changes without movement.

## Verification

A Node contract test checks the two triggers, delayed iframe assignment, loading state, load-event reveal, close action, and reduced-motion support. The page is then tested through the local Angular server.

