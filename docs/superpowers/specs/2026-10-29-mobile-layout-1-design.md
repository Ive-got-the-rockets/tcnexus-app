# Mobile Layout 1 Design

## Goal

Create an isolated mobile-only page at `/mobile-layout-1` so mobile experiments cannot alter the current site chrome or existing routes.

## Structure

The page owns a compact mobile header and embeds the existing Layout Style 3 catalog beneath it. The standard application header and footer are disabled only for this route through existing route data.

## Header

- Left: existing `TC Nexus` wordmark.
- Right: cart icon, profile icon, then a hamburger button.
- Hamburger menu: Home, Trading Courses, Platform Courses, Shows, and Store.
- The menu is a full-width dropdown below the fixed header, opens on tap, closes from its close button or after choosing an item, and exposes its state with `aria-expanded`.
- Touch targets are at least 44px and keyboard focus remains visible.

## Isolation

All markup, behavior, and styling live under `features/mobile-layout-1`. Existing desktop and tablet components are not restyled. The only shared-file change is route registration.

## Verification

Contract tests verify the isolated route, semantic control order, complete navigation, accessible menu state, and mobile-only CSS. The Angular build and browser preview verify integration at 390 x 844.
