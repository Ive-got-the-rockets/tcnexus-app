# Local Mock Catalog Design

## Goal

Populate the local TC Nexus frontend with deterministic demo content for visual and interaction testing without changing live WordPress data, production configuration, or release artifacts.

## Scope

The local mock API will expose:

- 10 platform courses.
- 10 trading courses.
- 10 shows.

The records will be available automatically whenever the local frontend uses the existing mock API. Existing real/demo records that support current tests will remain available unless they conflict with the requested catalog counts; the new records will be clearly identifiable as local demo content.

## Architecture and isolation

The existing `frontend/mock-api/server.js` remains the single source of local catalog data. New records will use high, reserved IDs and a local-demo marker so they cannot collide with normal content IDs or be mistaken for production records.

Artwork will be stored in `frontend/public/mock-content/` as local SVG poster assets. Each asset will be self-contained and deterministic, with distinct visual systems for trading, platform, and show content. No assets will be uploaded to WordPress and no production API endpoints will be changed.

`frontend/src/environments/environment.ts` will continue to serve local data through the existing mock API path. `environment.prod.ts` will remain untouched.

## Content model

Each mock record will follow the existing `Course`/`CourseDetail` response shape:

- `title`, `excerpt`, `thumbnail`, `image`, `course_types`, and `lesson_count` for catalog cards and featured content.
- `configured_levels` and generated level data for detail-page compatibility.
- Generated placeholder lessons with local poster thumbnails and no external video dependency, except where existing test records require one.
- Shows will use `course_types: ['Shows']` and show-specific poster art.

The mock API’s existing detail-generation path will continue to provide compatible course details and lessons for the new records.

## Visual direction

Use a streaming-platform poster language rather than generic random photography:

- Shows: cinematic title cards, episode-series framing, bold broadcast-style typography, and darker atmospheric palettes.
- Trading courses: market-grid motifs, chart lines, price markers, and high-contrast electric accents.
- Platform courses: interface-grid motifs, system diagrams, and cooler instructional palettes.

Each card image will have a matching larger hero image so the existing catalog, featured hero, hover preview, and detail page all render consistently.

## Verification

After implementation:

1. Run the local mock API and frontend build.
2. Confirm 10 local platform records, 10 local trading records, and 10 local shows are returned by the mock routes.
3. Confirm the home, trading, platform, and shows routes render the new cards.
4. Open representative detail pages and verify generated lessons and local artwork render without external media requirements.
5. Run the existing frontend contract/unit tests relevant to the catalog and confirm production environment files are unchanged.

## Out of scope

- Uploading media or records to WordPress.
- Changing the live API or production environment configuration.
- Replacing existing real content.
- Creating a production content-seeding mechanism.
