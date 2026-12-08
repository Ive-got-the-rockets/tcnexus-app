# Coming Soon Content State

## Goal

Allow administrators to mark an individual course, show, or magazine issue as Coming Soon while keeping it published and fully accessible. The public site must make the state visible on carousel cards and detail pages.

## Data Model

Each course, show, and magazine issue stores a boolean `coming_soon` value. It defaults to `false` when missing, preserving existing content behavior. The backend validates and persists the value through each builder's normal save operation and exposes it in the corresponding public REST response.

## Builder Experience

Each course, show, and magazine builder presents an accessible Coming Soon toggle immediately to the left of Publish. Its value is saved with the item. The option is independent of publication status: an item may be published and Coming Soon at the same time.

## Public Experience

When `coming_soon` is true:

- Course, show, and magazine carousel cards display a white, black-text `COMING SOON` tab anchored at the card's top-right corner, matching the supplied reference's treatment.
- The corresponding single page displays a large `COMING SOON` label in the hero media region identified in the supplied reference.
- Cards and detail pages retain their existing pointer, keyboard, carousel, and routing behavior. The label is informational only.

The detail-page state is conveyed accessibly in page content; the decorative hero treatment is hidden from assistive technology. Styling must remain legible over artwork and reflow cleanly on narrow viewports.

## Scope Boundaries

This change does not add schedules, release dates, access restrictions, or a third publication state. Turning the toggle off immediately removes the public indicators after the normal content refresh.

## Verification

Tests will first demonstrate that the saved value reaches the relevant public API response, and that enabled course, show, and magazine items render both required public indicators while disabled items do not. Existing builder save behavior, carousel navigation, and frontend build verification will also run.
