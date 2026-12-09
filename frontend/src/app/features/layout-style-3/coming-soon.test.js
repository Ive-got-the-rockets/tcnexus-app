const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..', '..', '..', '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

test('Coming Soon content renders on every requested carousel card', () => {
  const template = read('frontend', 'src', 'app', 'features', 'layout-style-3', 'layout-style-3.html');
  const styles = read('frontend', 'src', 'app', 'features', 'layout-style-3', 'layout-style-3.scss');

  assert.match(template, /@if \(show\.coming_soon\)[\s\S]{0,180}COMING SOON/);
  assert.match(template, /@if \(course\.coming_soon\)[\s\S]{0,180}COMING SOON/);
  assert.match(template, /@if \(issue\.coming_soon\)[\s\S]{0,180}COMING SOON/);
  assert.match(styles, /\.content-coming-soon-tab\s*\{/);
});

test('Coming Soon content renders on course/show and magazine detail pages', () => {
  const courseTemplate = read('frontend', 'src', 'app', 'features', 'course-detail', 'course-detail.html');
  const issueTemplate = read('frontend', 'src', 'app', 'features', 'magazine-issue', 'magazine-issue.html');

  assert.match(courseTemplate, /@if \(c\.coming_soon\)[\s\S]{0,180}COMING SOON/);
  assert.match(issueTemplate, /@if \(issue\.coming_soon\)[\s\S]{0,180}COMING SOON/);
});

test('Coming Soon content renders as a large bottom-right featured tab', () => {
  const template = read('frontend', 'src', 'app', 'features', 'layout-style-3', 'layout-style-3.html');
  const styles = read('frontend', 'src', 'app', 'features', 'layout-style-3', 'layout-style-3.scss');

  assert.match(template, /@if \(course\.coming_soon\)[\s\S]{0,160}featured-coming-soon-tab/);
  assert.match(template, /@if \(issue\.coming_soon\)[\s\S]{0,160}featured-coming-soon-tab/);
  assert.match(styles, /\.featured-coming-soon-tab\s*\{[\s\S]{0,400}bottom:\s*0/);
  assert.match(styles, /\.featured-coming-soon-tab\s*\{[\s\S]{0,400}right:\s*0/);
  assert.match(styles, /\.featured-coming-soon-tab\s*\{[\s\S]{0,400}padding:\s*10px\s+20px/);
  assert.match(styles, /\.featured-coming-soon-tab\s*\{[\s\S]{0,400}border-radius:\s*12px\s+0\s+0\s+0/);
});

test('carousel rows place Coming Soon shows and courses after available content', () => {
  const component = read('frontend', 'src', 'app', 'features', 'layout-style-3', 'layout-style-3.ts');

  assert.match(component, /function sortComingSoonLast\(items: readonly Course\[\]\): Course\[\]/);
  assert.match(component, /tradingCourseItems = computed\(\(\) => sortComingSoonLast\(/);
  assert.match(component, /platformCourseItems = computed\(\(\) => sortComingSoonLast\(/);
  assert.match(component, /carouselShows = computed\(\(\) =>[\s\S]{0,180}sortComingSoonLast\(this\.shows\(\)\)/);
});
