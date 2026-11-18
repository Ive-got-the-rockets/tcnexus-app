# TC Lens Fixed Geometry and Shared Player Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply 4px frame gaps, a fixed 400px TC Lens app column, an always-visible 250px LLM frame, and the existing Mastering the Greeks lesson player in the video frame.

**Architecture:** Keep TC Lens Layout 01 as the layout owner. Replace the direct Vimeo iframe with a same-origin iframe targeting the existing lesson-player route, and change only the layout component’s grid sizing and overflow behavior.

**Tech Stack:** Angular 22 templates, SCSS Grid, existing Angular lesson-player route, Node contract tests.

---

### Task 1: Update the layout contract

**Files:**
- Modify: `frontend/tests/tc-lens-layout-01.test.js`

- [ ] **Step 1: Write the new failing expectations**

Replace the direct Vimeo assertion with:

```js
assert.match(template, /<iframe[\s\S]*?title="Mastering the Greeks lesson 1"[\s\S]*?src="\/courses\/55\/lessons\/66\?level=beginner"/);
```

Replace the LLM and geometry assertions with:

```js
assert.match(styles, /grid-template-columns:\s*minmax\(0, 1fr\) 400px/);
assert.match(styles, /grid-template-rows:\s*44px minmax\(260px, 1fr\) 250px/);
assert.match(styles, /gap:\s*4px/);
assert.match(styles, /\.tc-lens-layout__llm\s*\{[\s\S]*?height:\s*250px;[\s\S]*?min-height:\s*250px;[\s\S]*?max-height:\s*250px/);
assert.match(styles, /overflow-x:\s*hidden;[\s\S]*?overflow-y:\s*auto/);
assert.match(styles, /@media \(max-width:\s*900px\)[\s\S]*?grid-template-rows:\s*44px auto 250px minmax\(600px, 75dvh\)/);
assert.match(styles, /@media \(max-width:\s*900px\)[\s\S]*?\.tc-lens-layout__app\s*\{[\s\S]*?width:\s*min\(400px, 100%\)/);
```

- [ ] **Step 2: Run the focused test and verify it fails**

Run:

```powershell
cd frontend
node --test tests/tc-lens-layout-01.test.js
```

Expected: FAIL because the page still uses the direct Vimeo URL, 10px gaps, a flexible right column, and a 300px LLM frame.

### Task 2: Implement the approved geometry and shared player

**Files:**
- Modify: `frontend/src/app/features/tc-lens-layout-01/tc-lens-layout-01.html`
- Modify: `frontend/src/app/features/tc-lens-layout-01/tc-lens-layout-01.scss`
- Test: `frontend/tests/tc-lens-layout-01.test.js`

- [ ] **Step 1: Point the video iframe to the existing lesson player**

Set the video iframe source to:

```html
<iframe
  title="Mastering the Greeks lesson 1"
  src="/courses/55/lessons/66?level=beginner"
  allow="autoplay; fullscreen; picture-in-picture"
  allowfullscreen
></iframe>
```

- [ ] **Step 2: Apply the fixed desktop geometry**

Update the layout rules to:

```scss
grid-template-columns: minmax(0, 1fr) 400px;
grid-template-rows: 44px minmax(260px, 1fr) 250px;
gap: 4px;
overflow-x: hidden;
overflow-y: auto;
```

Update the LLM region to:

```scss
.tc-lens-layout__llm {
  grid-area: llm;
  height: 250px;
  min-height: 250px;
  max-height: 250px;
}
```

- [ ] **Step 3: Keep the 250px frame visible on narrow and short windows**

Use these narrow-screen rules:

```scss
@media (max-width: 900px) {
  .tc-lens-layout {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 44px auto 250px minmax(600px, 75dvh);
  }

  .tc-lens-layout__app {
    width: min(400px, 100%);
    min-height: 600px;
    justify-self: center;
  }
}
```

The page’s `min-height: 100dvh` plus `overflow-y: auto` allows the content to exceed a short viewport without clipping the LLM frame.

- [ ] **Step 4: Run the focused test**

Run:

```powershell
cd frontend
node --test tests/tc-lens-layout-01.test.js
```

Expected: 4 tests PASS, 0 tests FAIL.

- [ ] **Step 5: Run build and regression verification**

Run:

```powershell
cd frontend
npm run build
npm run test:all
```

Expected: build exits 0; TC Lens Layout 01 contracts pass; the documented unrelated course-overview contract may remain the only full-suite failure.

- [ ] **Step 6: Verify browser geometry**

At `http://localhost:4200/tc-lens-layout-01`, verify:

- Gap is 4px.
- App region is exactly 400px wide on desktop.
- LLM region is exactly 250px high.
- A short viewport scrolls far enough to reveal the complete LLM frame.
- The video iframe loads the existing lesson-player route and exposes the existing Plyr controls.
- No horizontal overflow or new console errors appear.

- [ ] **Step 7: Commit**

```powershell
git add frontend/tests/tc-lens-layout-01.test.js frontend/src/app/features/tc-lens-layout-01/tc-lens-layout-01.html frontend/src/app/features/tc-lens-layout-01/tc-lens-layout-01.scss docs/superpowers/plans/2026-10-28-tc-lens-fixed-geometry-and-shared-player.md
git commit -m "feat: refine tc lens layout geometry"
```
