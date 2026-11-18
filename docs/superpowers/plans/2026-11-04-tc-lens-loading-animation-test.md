# TC Lens Loading Animation Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an isolated local page that demonstrates the TC Lens right-dock animation running while a delayed iframe loads.

**Architecture:** Add one static test page and one delayed iframe document under Angular's public assets. A small DOM contract test verifies the behavior without importing production player code.

**Tech Stack:** HTML, CSS, browser JavaScript, Node test runner, Angular development server

---

### Task 1: Define the loading-animation contract

**Files:**
- Create: `frontend/tests/tc-lens-loading-animation-demo.test.js`

- [ ] Write a Node test that requires manual and backend-cue triggers, loading-state text, delayed iframe source assignment, iframe load handling, close handling, and reduced-motion CSS.
- [ ] Run `node --test tests/tc-lens-loading-animation-demo.test.js` from `frontend` and verify it fails because the page does not exist.

### Task 2: Build the isolated demonstration

**Files:**
- Create: `frontend/public/tc-lens-animation-test/index.html`
- Create: `frontend/public/tc-lens-animation-test/lens-frame.html`

- [ ] Add the standalone player, right-dock panel, bottom workspace, triggers, loader, iframe, close action, and responsive/reduced-motion styling.
- [ ] Make both triggers call `openLens()` and assign the iframe URL after the animation starts.
- [ ] Make the iframe `load` event reveal the embedded content and announce readiness.
- [ ] Run the focused Node test and verify it passes.

### Task 3: Verify in the local server

**Files:**
- No additional files.

- [ ] Run the frontend build and confirm it completes successfully.
- [ ] Start or reuse the Angular development server on port 4200.
- [ ] Open `/tc-lens-animation-test/` and verify both trigger paths, loader visibility, iframe reveal, and close/reopen behavior.

