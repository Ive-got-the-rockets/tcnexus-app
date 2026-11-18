# Course Type Validation and Admin Menu Grouping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make training/platform course type selection mandatory, remove the Shows selector from course editing, and group the main TC Nexus admin tools at the top of the WordPress sidebar with teal styling.

**Architecture:** Keep Shows as a separate builder mode that assigns the `shows` taxonomy automatically. Course Builder will render only non-Show taxonomy terms and enforce a non-empty course type both in the browser and in `handle_save()`, returning the editor with a visible warning for invalid Save Draft or Publish attempts. The four requested tools will become adjacent top-level admin menu entries at reserved positions near the top, with a small scoped admin stylesheet.

**Tech Stack:** WordPress PHP admin hooks, existing Course Builder JavaScript/CSS, Node.js source-contract tests.

---

### Task 1: Add failing coverage for the course-type contract

**Files:**
- Modify: `wordpress-plugin/tcnexus-lms/tests/course-type-required.test.js`
- Create: `wordpress-plugin/tcnexus-lms/tests/admin-menu.test.js`

- [x] **Step 1: Add assertions for the required behavior**

Assert that course type rendering excludes the `shows` term, the server handler invokes a course-type validation before saving, the invalid save redirects with an error marker, and the four requested admin entries use adjacent top-level positions plus the teal menu stylesheet.

- [x] **Step 2: Run the focused tests and verify RED**

Run:

```powershell
node --test wordpress-plugin/tcnexus-lms/tests/course-type-required.test.js wordpress-plugin/tcnexus-lms/tests/admin-menu.test.js
```

Expected: the new assertions fail because the current PHP still renders every taxonomy term, the handler accepts empty course types, and the menu entries are not grouped at the top.

### Task 2: Remove Shows from the Course Builder type selector

**Files:**
- Modify: `wordpress-plugin/tcnexus-lms/includes/class-tcnexus-course-builder.php`

- [x] **Step 1: Filter the course-mode taxonomy list**

After loading `$all_types`, remove the term whose slug is `shows` only when rendering a normal course. Keep the Show builder’s hidden automatic `shows` value unchanged.

- [x] **Step 2: Run the focused contract test**

Run the same Node test command and verify the selector assertions pass while server-validation assertions remain red.

### Task 3: Enforce course type on every course save

**Files:**
- Modify: `wordpress-plugin/tcnexus-lms/includes/class-tcnexus-course-builder.php`
- Modify: `wordpress-plugin/tcnexus-lms/assets/course-builder.js`

- [x] **Step 1: Add a server-side validation helper**

Create a private helper that checks the sanitized beginner-level `course_types` array for normal courses and returns a clear `Course type required` error response path. Shows bypass this check because their category is assigned automatically.

- [x] **Step 2: Reject invalid Save Draft and Publish submissions before `wp_update_post()`**

After sanitizing levels and determining builder mode, stop the save when a normal course has no beginner course type. Redirect back to the same builder URL with the active language/level/tab and `course_type_required=1`, preserving the draft instead of publishing it.

- [x] **Step 3: Render a visible admin notice for the redirect marker**

Add a warning notice near the course builder header when `course_type_required=1`, with the message “Choose a course type before saving this course.” The existing JavaScript submit guard remains as immediate feedback, but the server check is authoritative.

- [x] **Step 4: Make the client warning name match the save action**

Use the existing course-type modal for browser submits and update its copy from “before leaving” to “before saving or publishing” so the user receives the same explanation for either action.

- [x] **Step 5: Run focused and full plugin tests**

Run:

```powershell
node --test wordpress-plugin/tcnexus-lms/tests/course-type-required.test.js wordpress-plugin/tcnexus-lms/tests/admin-menu.test.js
node --test wordpress-plugin/tcnexus-lms/tests/*.test.js
```

Expected: all tests pass.

### Task 4: Group the requested TC Nexus tools at the top of wp-admin

**Files:**
- Modify: `wordpress-plugin/tcnexus-lms/includes/class-tcnexus-course-builder.php`
- Modify: `wordpress-plugin/tcnexus-lms/includes/class-tcnexus-global-lessons.php`
- Modify: `wordpress-plugin/tcnexus-lms/includes/class-tcnexus-animations-settings.php`
- Modify: `wordpress-plugin/tcnexus-lms/includes/class-tcnexus-admin-menu.php`
- Create: `wordpress-plugin/tcnexus-lms/assets/admin-menu.css`
- Modify: `wordpress-plugin/tcnexus-lms/tcnexus-lms.php`

- [x] **Step 1: Convert Course Builder into a visible top-level entry**

Register `tcnexus-course-builder` with `add_menu_page()` at an adjacent reserved position, preserving its existing page slug, renderer, redirects, and hidden editor behavior.

- [x] **Step 2: Move Global Lessons, Animations, and Shows beside it**

Use adjacent reserved positions for `tcnexus-global-lessons`, `tcnexus-animations`, and `tcnexus-show-builder`. Keep existing child pages and direct links working.

- [x] **Step 3: Add the scoped teal menu styling**

Enqueue `admin-menu.css` on admin screens. Target only the four TC Nexus menu slugs and set their icon/label accent, active state, and hover state to the Course Builder teal (`#5fc7a8`), without changing unrelated WordPress menus.

- [x] **Step 4: Run menu contract and full tests**

Run the full plugin Node test suite and `git diff --check`.

### Task 5: Package and hand off the backend update

**Files:**
- Refresh: `release/tcnexus-lms-plugin.zip`

- [x] **Step 1: Confirm changed PHP/JS/CSS files are included**

Create the plugin ZIP from `wordpress-plugin/tcnexus-lms` with the plugin directory as the archive root.

- [x] **Step 2: Verify archive contents and report deployment instructions**

Confirm the ZIP includes the Course Builder PHP/JS/CSS, menu PHP/CSS, and tests are not required on the live server. Tell the user to replace the existing plugin folder/ZIP on WordPress and activate the updated plugin if WordPress asks.
