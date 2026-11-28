const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const styles = fs.readFileSync(
  path.join(__dirname, '..', 'src/app/features/layout-style-3/layout-style-3.scss'),
  'utf8',
);

assert.match(
  styles,
  /\.style-row\s*\{[\s\S]*?padding: 0 0 0;/,
  'Only the track owns the expanded-card buffer, leaving the next carousel 80px below the prior one.',
);

assert.match(
  styles,
  /--carousel-headroom:\s*170px/,
  'The first carousel retains its established header alignment.',
);

assert.match(
  styles,
  /\.style-carousel__track\s*\{[\s\S]*?padding: var\(--carousel-headroom\) 0 0;/,
  'Closed carousels do not permanently reserve expanded-card space.',
);

assert.match(
  styles,
  /\.style-carousel__track\s*\{[\s\S]*?padding-bottom: var\(--carousel-expanded-space\);[\s\S]*?margin-bottom: calc\(-1 \* var\(--carousel-expanded-space\)\);/,
  'Every track retains a clipped-overflow-safe expansion area while canceling it from layout flow.',
);

assert.doesNotMatch(
  styles,
  /\.style-carousel__track:has\(.style-card__art:hover, \.style-card__details:hover\)\s*\{[\s\S]*?padding-bottom:/,
  'Hovering a card must not change a carousel track height or move the rows below it.',
);

assert.match(styles, /\.style-row--live\s*\{[\s\S]*?z-index: 12;/, 'Live cards stack over Shows.');
assert.match(styles, /\.style-row--shows\s*\{[\s\S]*?z-index: 10;/, 'Show cards stack over Trading Courses.');
assert.match(styles, /\.style-row--trading\s*\{[\s\S]*?z-index: 3;/, 'Trading Course cards stack over Past Live Shows.');
assert.match(styles, /\.style-row--past-live\s*\{[\s\S]*?z-index: 2;/, 'Past Live Show cards stack over Platform Courses.');
assert.match(styles, /\.style-row--platform\s*\{[\s\S]*?z-index: 1;/, 'Platform Courses are the backmost carousel layer.');

assert.match(
  styles,
  /\.style-page--live-only > \.style-row--live \+ \.live-schedule\s*\{[\s\S]*?margin: 80px 0 4rem;/,
  'The Live page Weekly Live Schedule sits exactly 80px below the Live Shows carousel.',
);

assert.doesNotMatch(
  styles,
  /\.style-row--(?:live|shows|trading|platform) \.style-carousel__track\s*\{[\s\S]*?padding-bottom: var\(--carousel-headroom\);/,
  'Row-specific selectors must not permanently restore the expanded-card buffer.',
);

assert.match(
  styles,
  /transform: translateY\(-8px\) scale\(1\.1\)/,
  'Card expansion stays inside the reserved track space.',
);

assert.doesNotMatch(
  styles,
  /\.style-row--(?:platform|trading|past-live)\s*\{[\s\S]*?margin-top: -350px;/,
  'Carousel rows must not use legacy negative-margin overlap positioning.',
);

assert.doesNotMatch(
  styles,
  /\.style-row--(?:live|shows|trading) \.style-carousel__track\s*\{[\s\S]*?margin-bottom: -170px;/,
  'Expanded-card headroom must remain in document flow so controls stay visible.',
);

console.log('live-to-shows spacing contract passes');
