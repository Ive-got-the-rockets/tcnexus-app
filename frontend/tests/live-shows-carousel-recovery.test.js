const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const appRoot = path.resolve(__dirname, '..', 'src', 'app', 'features', 'layout-style-3');
const source = fs.readFileSync(path.join(appRoot, 'layout-style-3.ts'), 'utf8');
const template = fs.readFileSync(path.join(appRoot, 'layout-style-3.html'), 'utf8');
const styles = fs.readFileSync(path.join(appRoot, 'layout-style-3.scss'), 'utf8');

test('homepage loads and renders the current and upcoming Live Shows carousel', () => {
  assert.match(source, /getLiveShows\(\)/);
  assert.match(source, /liveShows\s*=\s*signal<LiveShow\[\]>/);
  assert.match(template, /Live This Week/);
  assert.match(template, /currentLiveShows\(\)\.length > 0/);
  assert.match(source, /this\.liveShows\.set\(activeOrUpcomingLiveShows\.map/, 'Current and upcoming Live Shows populate the primary carousel');
  assert.match(source, /pastLiveShowCourses/, 'Completed broadcasts are retained for the Past Live Shows carousel');
  assert.doesNotMatch(source, /this\.liveShows\.set\(orderedLiveShows\.map/, 'Completed broadcasts must not appear in the primary Live Shows carousel');
  assert.match(source, /return this\.liveShows\(\)\.filter\(show => activeIds\.has\(Number\(show\.id\)\)\);/,
    'The primary Live Shows carousel updates when the one-second clock crosses a show end time.');
});

test('homepage retains the Live menu mode and countdown presentation', () => {
  assert.match(source, /LandingMode = 'home' \| 'trading' \| 'platform' \| 'shows' \| 'live'/);
  assert.match(source, /liveCountdown\(/);
  assert.match(template, /style-live-now-action/);
});

test('landing content is released by the first available feed instead of waiting for every catalog request', () => {
  assert.match(source, /merge\(\.\.\.feeds\)\.pipe\(\s*scan\(/,
    'Each catalog feed must update the page as soon as it arrives.');
  assert.doesNotMatch(source, /forkJoin\(\{[\s\S]*?courses:[\s\S]*?shows:[\s\S]*?liveShows:/,
    'A slow catalog feed must not block all visible landing content.');
  assert.match(source, /this\.contentReady\.set\(true\);/,
    'The loading layer is released after the first successful feed update.');
});

test('active Live Shows lead the carousel and featured content', () => {
  assert.match(source, /isLiveNow\(/);
  assert.match(source, /const aLive = this\.isLiveNow\(a\)/);
  assert.match(source, /const activeLiveShow = filtered\.find\(item => this\.isLiveNow\(item\)\)/);
  assert.match(template, /style-card__live-now/);
  assert.match(styles, /style-card__live-now[\s\S]*color: #ff3b30[\s\S]*16px/);
  assert.match(source, /const now = this\.countdownNow\(\);[\s\S]*?\.filter\(item => !this\.isLiveShow\(item\) \|\| !this\.hasLiveShowEnded\(item, now\)\)/,
    'Completed Live Shows are excluded from every featured-slider candidate list.');
  assert.match(source, /private refreshFeaturedAfterLiveShowEnd\(\): void/, 'The active featured slide is replaced when its Live Show ends.');
});

test('live schedule centers the moving calendar on the current time and retires completed events', () => {
  assert.match(source, /SCHEDULE_COLUMN_WIDTH\s*=\s*250/);
  assert.match(styles, /--schedule-column-width:\s*250px/);
  assert.match(source, /scheduleEventIsLive\(show: Course\)/);
  assert.match(source, /tone:\s*this\.scheduleEventIsLive\(show\)[\s\S]{0,40}'red'[\s\S]{0,40}'cyan'/);
  assert.doesNotMatch(source, /title: 'Live with Lex', offset: 150, duration: 120, tone: 'red'/);
  assert.match(source, /viewport\.scrollLeft\s*=\s*Math\.max\(0,\s*this\.scheduleNowOffset\(\)\s*-\s*viewport\.clientWidth\s*\/\s*2\)/);
  assert.match(template, /@if \(show\.tone === 'red'\)/);
});

test('expanded carousel cards keep their action controls in view', () => {
  assert.match(styles, /transform: translateY\(-8px\) scale\(1\.1\)/, 'Expanded cards use a restrained lift that leaves room for their controls');
});

test('vertical wheel input over an expanded card scrolls the page instead of the carousel track', () => {
  assert.match(source, /protected redirectCarouselWheel\(event: WheelEvent\): void/);
  assert.match(source, /closest\('\.style-carousel__track'\)/);
  assert.match(source, /event\.preventDefault\(\);[\s\S]*?window\.scrollBy\(\{ top: event\.deltaY/);
});

test('Live page places completed broadcasts beneath the current and upcoming carousel', () => {
  assert.match(template, /@if \(liveOnly\(\) && pastLiveShowCourses\(\)\.length > 0\)/,
    'Past Live Shows are available only on the Live route.');
  assert.match(template, /<section class="style-row style-row--past-live"[\s\S]*?Past Live Shows/,
    'The completed-broadcast carousel has an explicit title');
});
