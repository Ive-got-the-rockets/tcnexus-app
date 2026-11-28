const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const styles = fs.readFileSync(path.join(root, 'src/app/app.scss'), 'utf8');
const layoutTemplate = fs.readFileSync(path.join(root, 'src/app/features/layout-style-3/layout-style-3.html'), 'utf8');
const layoutStyles = fs.readFileSync(path.join(root, 'src/app/features/layout-style-3/layout-style-3.scss'), 'utf8');

assert.match(styles, /\.site-footer\s*\{[\s\S]*?padding: 15px 20px 10px;/,
  'The footer leaves exactly 10px between its content area and the viewport edge.');
assert.match(styles, /\.footer__copyright\s*\{[\s\S]*?margin: 0;/,
  'The copyright paragraph cannot retain a browser default margin that defeats footer padding.');
assert.match(layoutTemplate, /\[class\.style-row--past-live--last\]="liveOnly\(\) \|\| carouselPlatformCourses\(\)\.length === 0"/,
  'Past Live Shows are marked only when they are the final visible carousel.');
assert.match(layoutStyles, /\.style-row--past-live--last\s*\{[\s\S]*?padding-bottom: 150px;/,
  'The final Past Live Shows carousel has 150px before the footer.');

console.log('site footer spacing contract passes');
