# Frontend deployment — 30 October 2026

Frontend deployed to https://dev.tcnexus.tv/ using the existing Vercel tcnexus-app project.
Deployment ID: dpl_42yLEgtJNscXX1sq6Wg9Jm6BchCi
Deployment URL: https://tcnexus-c085p1ivc-los-cocos-projects.vercel.app
Previous deployment (rollback reference): dpl_9fncED12c7GjGMHFPbXiEi46stQE / https://tcnexus-miyn9n0ut-los-cocos-projects.vercel.app

Uploaded only compiled frontend files through prebuilt deployment. No backend/plugin, database, private config, account or Git changes were deployed/pushed. The user is handling the backend separately.

Verification: homepage, Layout 1 and /tc-auth/callback each return HTTP200. Live main-2WMCCPX5.js SHA256 matches the tested local production build. No Cross-Origin-Opener-Policy header is present on the Layout 1 response. Browser renders the new frontend shell. Real TradeCheetah login remains unverified and disabled until the backend is configured and enabled.

The production lesson default remains Layout 0. Layout 1 is available at /tc-lens-layout-01?courseId=<course>&lessonId=<lesson>. Local development still defaults course links to Layout 1, as previously agreed.

## Layout 1 follow-up

Deployment dpl_2QazHu33yDcMKvtHcfCJs7zcLprh, https://tcnexus-5h3t6xmva-los-cocos-projects.vercel.app, promoted to dev.tcnexus.tv. Normal lesson routes now open Layout 1 on the live frontend; this supersedes the production Layout 0 default described above. Backend unchanged. 106 unit tests, 73 contracts and production build pass. Browser confirms `/courses/6/lessons/16` redirects to `/tc-lens-layout-01?courseId=6&lessonId=16`, with one embedded workspace player bypassing the redirect.
