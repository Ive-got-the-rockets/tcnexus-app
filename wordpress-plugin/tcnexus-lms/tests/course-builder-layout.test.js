const assert = require('node:assert/strict');
const fs = require('node:fs');

const builder = fs.readFileSync('wordpress-plugin/tcnexus-lms/includes/class-tcnexus-course-builder.php', 'utf8');

assert.match(
  builder,
  /name="levels\[__LEVEL__\]\[lessons\]\[new\]\[__INDEX__\]\[description\]"[\s\S]*?<\/textarea>\s*<\/div>\s*<\/div>\s*<div class="tcn-lesson-card__row tcn-lesson-card__row--video">/,
  'new lesson template closes the top fields row before video controls'
);

assert.match(
  builder,
  /\$instructor_names\s*=\s*self::get_course_instructor_names\(\s*\$course->ID\s*\)/,
  'course detail rows render instructors assigned to any language or level'
);
assert.match(
  builder,
  /\$guest_id\s*=\s*absint\(\s*\$primary_levels\['beginner'\]\['guest_id'\]\s*\?\?\s*0\s*\)/,
  'course detail rows initialize the primary-level guest safely'
);
assert.match(
  builder,
  /\$guest\s*=\s*\$guest_id\s*\?\s*get_post\(\s*\$guest_id\s*\)\s*:\s*null/,
  'course detail rows resolve a guest only when a guest is assigned'
);
assert.doesNotMatch(
  builder,
  /<b>Instructor:<\/b>[\s\S]{0,100}\$instructor\s*\?/,
  'course detail rows do not reference the old undefined instructor variable'
);

assert.match(
  builder,
  /function\s+get_course_instructor_names\s*\(\s*\$course_id\s*\)/,
  'course lists share an instructor lookup across every configured language and level'
);
assert.ok(
  (builder.match(/self::get_course_instructor_names\(\s*\$course->ID\s*\)/g) || []).length >= 2,
  'both detail and card views render the course instructor list'
);
assert.match(builder, /<b>Instructor:<\/b>[\s\S]{0,100}\$instructor_names/, 'detail view displays the shared instructor names');
assert.match(
  builder,
  /tcn-course-card__people[\s\S]{0,250}Instructor:[\s\S]{0,120}\$instructor_names/,
  'card view displays the shared instructor names'
);

console.log('course builder layout contract passes');
