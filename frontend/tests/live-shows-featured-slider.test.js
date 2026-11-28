const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const component = fs.readFileSync(path.join(root, 'src/app/features/layout-style-3/layout-style-3.ts'), 'utf8');
const template = fs.readFileSync(path.join(root, 'src/app/features/layout-style-3/layout-style-3.html'), 'utf8');

assert.match(component, /liveShowCourses/);
assert.match(component, /activeOrUpcomingLiveShowCourses/);
assert.match(component, /protected isLiveShow\(course: Course\): boolean/);
assert.match(component, /this\.router\.navigate\(\['\/live', String\(course\.id\)\]\)/);
assert.match(template, /@if \(!isLiveShow\(course\)\)/);
assert.match(component, /const initialFeatured = this\.featured\(\);[\s\S]*?const featured = currentLiveShow\s*\?\? initialFeatured\s*\?\?/,
  'The first featured item remains stable while the remaining catalog feeds arrive.');

console.log('live shows featured slider contract passes');
