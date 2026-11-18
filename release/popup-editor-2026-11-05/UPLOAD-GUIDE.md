# Registration popup editor — local release, 5 November 2026

Nothing in this release has been uploaded to the live site.

## 1. Backend: upload all five files together

Extract `backend-upload.zip` into the WordPress installation root, preserving paths. Back up the existing registration-settings PHP file before replacing it. Do not replace the entire plugin with this partial ZIP and do not install it through Plugins > Add New; it contains only the changed files.

- `wp-content/plugins/tcnexus-lms/includes/class-tcnexus-registration-settings.php` — replace.
- `wp-content/plugins/tcnexus-lms/includes/class-tcnexus-popup-editor.php` — new.
- `wp-content/plugins/tcnexus-lms/assets/popup-editor.html` — new.
- `wp-content/plugins/tcnexus-lms/assets/popup-editor-defaults.json` — new.
- `wp-content/plugins/tcnexus-lms/assets/neon-cheetah.png` — new.

Upload the four new files first, then replace `class-tcnexus-registration-settings.php` last so it never references missing files. The plugin bootstrap and REST route do not need changing. No database migration or plugin reactivation is required. Existing pricing settings are preserved.

## 2. Frontend: publish the matching compiled build

Publish the complete contents of `frontend-build.zip` through the existing deployment process for `dev.tcnexus.tv`. It contains `index.html`, the hashed JS/CSS files, and public assets. Source TypeScript files are not browser uploads. Preserve the hosting configuration and SPA fallback for lesson URLs.

If the frontend is deployed from GitHub/Vercel instead of direct build uploads, `frontend-source-changes.zip` contains the seven source files for the same popup-only release. Apply them to the committed frontend baseline and build/deploy through that process. Do not upload both archives as competing deployments.

The frontend build was made from the current committed baseline with only the popup settings integration and retired-popup removal applied. Unrelated unfinished changes in the workspace are excluded. The normal backend archive is also limited to the popup files.

## 3. Open the editor

In WordPress, go to Membership > Popup Details. The editor has Appearance, Registration, Transition and Offer controls on the left, and stage/full-flow previews on the right. Choose a background through the WordPress Media Library. Save changes to persist to WordPress; Reset restores defaults in the editor and still requires saving. Export settings downloads a JSON backup.

Reload the frontend after saving settings. The public `/wp-json/tcnexus/v1/registration-settings` response now includes an `editor` object, and no longer exposes the retired `final_free` settings. The popup keeps both registration and offer stages. Closing the popup does not open the retired warning. Pricing/other membership settings remain available below the new editor.

## Scope

Test mode is intentionally retained as requested: Keep Watching Free simulates creation and does not create an account. This release connects editable popup configuration, not real account creation or billing. Discount/episode-count fields control displayed copy; changing those numbers does not change backend access rules, billing plans, or coupon enforcement.

## Validation

- 24 focused frontend settings tests passed.
- WordPress PHP syntax, sanitization, defaults, option round trip and editor rendering passed.
- Form save, pricing preservation, invalid nonce and unauthorized-save checks passed.
- Editor interaction tests passed for copy changes, discount substitution, image preview and save payload.
- Popup-only production build passed with the existing initial-bundle size warning.
- Live upload and authenticated browser Media Library verification are not performed by this local release.
