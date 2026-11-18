# Featured Platform Courses and Carousel Visibility

## Goal

Make platform courses eligible for the featured slider while keeping any currently featured course or show visible in its carousel.

## Behavior

- On the home page, the featured slider candidate pool includes trading courses, platform courses, and shows.
- On trading-course, platform-course, and shows pages, the featured slider remains scoped to that page's content type.
- Being selected for the featured slider does not remove a course or show from its carousel.
- Existing featured rotation, explicit featured-item selection, and carousel order remain unchanged otherwise.

## Implementation and validation

Update the Layout 3 featured candidate/rotation logic and remove featured-item exclusion from the relevant carousel item lists. Add regression tests proving that platform courses may be featured on home and featured items are not filtered out of their carousels. Run focused tests and the relevant frontend checks.
