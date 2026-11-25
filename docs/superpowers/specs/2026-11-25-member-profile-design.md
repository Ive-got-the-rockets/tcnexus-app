# TC Nexus Member Profile Design

Date: 2026-11-25

## Purpose

Create a private member Profile page that lets a signed-in viewer continue watching, review account information, manage membership and payment details, choose or upload a profile image, and inspect watch history. This is not a public creator profile.

## Visual direction

Use the approved editorial-dashboard mockup as the visual source of truth. The page uses the existing TC Nexus dark streaming language: near-black page surfaces, charcoal cards, Barlow typography, warm off-white copy (`#F0EEEA`), thin dividers, and cyan (`#00cce6`) only for active progress and primary actions. Do not introduce green.

## Layout

Desktop uses a fixed-width profile column at left and a main content column at right.

1. **Profile column**
   - Page label: `My Profile`.
   - Circular chosen avatar, member name, and current membership label.
   - `Profile photo` controls: selectable generated TC Nexus avatars and an `Upload photo` action.
2. **Recently Watched**
   - The first and most prominent main-content section.
   - Three landscape continuation cards with artwork, title, play affordance, duration/current time, and cyan progress bar.
3. **Membership and Payment details**
   - Two equal cards below Recently Watched.
   - Membership card shows plan name, active/paused state, next renewal, and a Pause Membership action.
   - Payment card shows a masked payment method, the next payment date, and Update payment method action.
4. **Watch History**
   - A lower full-width history list with thumbnail, title, content type/episode information, watched timestamp, duration, and replay action.

On smaller screens, stack the profile summary, Recently Watched, management cards, and Watch History in that order.

## Data and behavior

- The page is available only to an authenticated member; unauthenticated visitors use the existing Join or Log In flow.
- Recently Watched and Watch History use watch-progress data already collected by the app. If a member has no activity, show a calm empty state instead of dummy content.
- The current membership tier and payment detail are read-only display values until Stripe subscription management is implemented.
- Pause Membership opens a confirmation interaction. The control must communicate that pausing is not cancellation; actual pause/resume billing behavior will connect to Stripe in the payment phase.
- Avatar selection persists on the member profile. Upload accepts a user-selected image and uses the same circular crop treatment as generated avatars.

## Scope boundaries

- Do not build a public profile or creator profile.
- Do not implement Stripe billing mutations yet; build the account-management UI and its integration seam only.
- Do not replace existing registration, Checkout, or Pricing flows.

## Verification

- Visual checks: desktop and mobile layout, correct brand colors/type, no green styling, and clear hierarchy with Recently Watched first.
- Behavior checks: protected route, avatar selection/upload UI, empty watch states, watch-history display, and membership pause confirmation.
- Existing frontend build and relevant unit/contract tests must pass.
