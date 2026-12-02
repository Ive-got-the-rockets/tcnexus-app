const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const template = fs.readFileSync(path.join(__dirname, 'course-detail.html'), 'utf8');
const styles = fs.readFileSync(path.join(__dirname, 'course-detail.scss'), 'utf8');

assert.match(template, /You are currently viewing \{\{ selectedLevelLabel\(c\) \}\} Level/);
assert.match(template, /detail__level-status/);
assert.match(styles, /\.detail__level-status[\s\S]*font-size:\s*16px/);
