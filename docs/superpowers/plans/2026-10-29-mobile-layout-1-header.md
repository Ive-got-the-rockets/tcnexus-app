# Mobile Layout 1 Header Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an isolated `/mobile-layout-1` page with TC Nexus branding, cart/profile actions, and a complete hamburger navigation.

**Architecture:** A standalone Angular page imports the existing Layout Style 3 catalog and supplies its own mobile chrome. Route data hides the global chrome so current pages remain unchanged.

**Tech Stack:** Angular 22, TypeScript, SCSS, Node contract tests

---

### Task 1: Define the isolated route contract

**Files:**
- Create: `frontend/tests/mobile-layout-1.test.js`
- Modify: `frontend/src/app/app.routes.ts`

- [ ] Write a failing contract test asserting `/mobile-layout-1` uses `MobileLayout1Page` with `hideChrome: true`.
- [ ] Run `node --test tests/mobile-layout-1.test.js` and confirm it fails because the route and component do not exist.
- [ ] Register the component and route.

### Task 2: Build the accessible mobile header

**Files:**
- Create: `frontend/src/app/features/mobile-layout-1/mobile-layout-1.ts`
- Create: `frontend/src/app/features/mobile-layout-1/mobile-layout-1.html`
- Create: `frontend/src/app/features/mobile-layout-1/mobile-layout-1.scss`
- Test: `frontend/tests/mobile-layout-1.test.js`

- [ ] Extend the failing contract test to require the wordmark, cart, profile, hamburger, complete menu links, `aria-expanded`, 44px targets, and isolated page styles.
- [ ] Run the focused test and confirm the expected contract failures.
- [ ] Implement the standalone page, local menu signal, semantic header, and fixed dropdown.
- [ ] Run the focused test and confirm it passes.

### Task 3: Verify integration

**Files:**
- Verify: `frontend/src/app/features/mobile-layout-1/*`

- [ ] Run `npm run test:contracts` and confirm all contract tests pass.
- [ ] Run `npm run build` and confirm the Angular production build succeeds.
- [ ] Preview `/mobile-layout-1` at 390 x 844, open the hamburger, and verify there is no horizontal overflow.
