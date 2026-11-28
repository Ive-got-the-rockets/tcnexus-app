const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appRoot = path.join(__dirname, '..', 'src', 'app', 'features', 'layout-style-3');
const template = fs.readFileSync(path.join(appRoot, 'layout-style-3.html'), 'utf8');
const styles = fs.readFileSync(path.join(appRoot, 'layout-style-3.scss'), 'utf8');

assert.match(
  template,
  /@if \(liveOnly\(\) && currentLiveShows\(\)\.length === 0\) \{[\s\S]*?No Live Shows Scheduled[\s\S]*?\}\s*@else if \(featured\(\); as course\) \{/,
  'The Live route replaces any featured show slide when there are no current or upcoming Live Shows.',
);
assert.match(
  template,
  /class="style-live-empty-slide"\s+role="status"[\s\S]*?No Live Shows Scheduled/,
  'The empty slide exposes its message to assistive technology.',
);
assert.doesNotMatch(
  template,
  /style-row--live-empty/,
  'The empty state is not rendered as a small carousel card.',
);
assert.match(
  styles,
  /\.style-live-empty-slide\s*\{[\s\S]*?aspect-ratio:\s*8\s*\/\s*3;[\s\S]*?background:\s*var\(--ink\);[\s\S]*?align-items:\s*center;[\s\S]*?justify-content:\s*center;/,
  'The empty slide uses the featured-show frame, page background, and centered message.',
);
assert.match(
  styles,
  /\.style-live-empty-slide p\s*\{[^}]*font-size:\s*35px;/,
  'The empty-state message is set at the requested 35px size.',
);

console.log('live empty-state contract passes');
