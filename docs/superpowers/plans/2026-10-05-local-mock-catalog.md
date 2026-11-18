# Local Mock Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add deterministic local-only demo content for 10 platform courses, 10 trading courses, and 10 shows with self-contained poster artwork.

**Architecture:** Extend the existing `frontend/mock-api/server.js` catalog with reserved local-demo records and point each record at local SVG assets in `frontend/public/mock-content/`. Reuse the existing mock API detail/lesson generation path so catalog cards, featured heroes, hover previews, and detail pages all use the same data contract. Leave production environment configuration untouched.

**Tech Stack:** Angular 22 frontend, Node HTTP mock API, TypeScript model contracts, local SVG assets, Node/Vitest tests.

---

### Task 1: Add deterministic local poster artwork

**Files:**
- Create: `frontend/public/mock-content/*.svg` — 30 card posters and 30 matching hero posters.

- [ ] **Step 1: Define the poster asset naming contract**

Use one file pair per record: `show-01-card.svg`/`show-01-hero.svg`, `trading-01-card.svg`/`trading-01-hero.svg`, and `platform-01-card.svg`/`platform-01-hero.svg` through `10`. Card assets use a 16:9 viewBox; hero assets use a 1600:900 viewBox.

- [ ] **Step 2: Create the SVG poster files**

Each SVG must be self-contained and use only inline shapes, gradients, and text. Shows use cinematic dark gradients, broadcast framing, and a large show title. Trading uses chart lines, grid marks, and electric green/cyan accents. Platform uses interface panels, schematic lines, and cool blue/amber accents. Include the word `LOCAL DEMO` in a small label so the assets are unmistakable during testing.

- [ ] **Step 3: Verify the asset set**

Run `Get-ChildItem frontend/public/mock-content/*.svg | Measure-Object` and confirm 60 files exist. Confirm every generated file begins with `<svg` and contains `LOCAL DEMO`.

### Task 2: Add local-demo catalog records

**Files:**
- Modify: `frontend/mock-api/server.js` — add 10 platform records, 10 trading records, and 10 show records with reserved IDs and local asset paths.

- [ ] **Step 1: Add the 30 catalog records**

Use reserved IDs `7101`–`7110` for trading, `7201`–`7210` for platform, and `7301`–`7310` for shows. Every record includes `local_demo: true`, a category-appropriate title/excerpt, a local thumbnail path, a local hero image path, a `course_types` array, and a positive lesson count. Shows use `course_types: ['Shows']`; platform records include `Platform`; trading records do not include `Platform`.

- [ ] **Step 2: Keep the existing mock records and production data isolated**

Do not edit `frontend/src/environments/environment.prod.ts`, WordPress plugin data, release archives, or live API code. Keep the new records inside the existing `courses` and `shows` mock arrays so the current endpoint behavior remains unchanged.

- [ ] **Step 3: Validate category counts in the mock API source**

Run a Node assertion script that loads the server source in a controlled test or checks the returned JSON through the mock API. Assert at least 10 `local_demo` platform courses, 10 `local_demo` trading courses, and 10 `local_demo` shows, and assert all local artwork paths begin with `/mock-content/`.

### Task 3: Add contract coverage for the local catalog

**Files:**
- Create: `frontend/tests/local-mock-catalog.test.js` — source/route contract checks for the local demo records.
- Modify: `frontend/package.json` only if a test script is needed; prefer the existing `test:contracts` script.

- [ ] **Step 1: Write the failing contract assertions**

Test the mock server source by starting it on an ephemeral port, request `/wp-json/tcnexus/v1/courses` and `/wp-json/tcnexus/v1/shows`, parse the JSON, filter `local_demo === true`, and assert the three requested counts plus local asset paths.

- [ ] **Step 2: Run the focused test**

Run `node --test frontend/tests/local-mock-catalog.test.js`. It should fail before the records/assets are fully added.

- [ ] **Step 3: Make the contract pass**

Use the existing mock server route shape; do not add a second API or frontend-only data source.

- [ ] **Step 4: Run the focused test again**

Run `node --test frontend/tests/local-mock-catalog.test.js` and expect a passing result.

### Task 4: Build and verify the local experience

**Files:**
- No planned source changes; only fix issues found in the preceding tasks.

- [ ] **Step 1: Run the local frontend build**

Run `npm run build` from `frontend/` and expect a successful Angular production build.

- [ ] **Step 2: Run the relevant test suites**

Run `npm run test:contracts` and `npm run test:unit` from `frontend/`. Existing failures unrelated to the mock catalog should be reported with their names and not masked.

- [ ] **Step 3: Verify local routes against the mock API**

Start the mock API and frontend locally, then verify `/`, `/trading-courses`, `/platform-courses`, `/shows`, and one representative `/courses/:id` page. Confirm the cards and detail artwork load from `/mock-content/` and no request is sent to the production API during local testing.

- [ ] **Step 4: Review the final diff**

Confirm the diff is limited to the local mock API, local poster assets, optional contract coverage, and this plan/spec documentation. Preserve all unrelated pre-existing worktree changes.
