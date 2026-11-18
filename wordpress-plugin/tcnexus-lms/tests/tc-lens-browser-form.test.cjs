// Generate the isolated form first: php tc-lens-llm-course-save.test.php --fixture in the WP container.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { JSDOM } = createRequire(path.resolve('frontend/package.json'))('jsdom');
const assert = require('node:assert/strict');
const dom = new JSDOM(fs.readFileSync(path.join(__dirname, 'course-save-fixture.html'), 'utf8'), {
  runScripts: 'outside-only', url: 'http://localhost:8082/wp-admin/admin.php?course_id=93', pretendToBeVisual: true,
});
try {
  dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  dom.window.eval(fs.readFileSync(path.join(__dirname, '../assets/course-builder.js'), 'utf8'));
  const d = dom.window.document;
  const section = d.querySelector('[data-tc-lens-timeline]');
  section.querySelector('.tcn-tc-lens-add').click();
  const row = Array.from(section.querySelectorAll('.tcn-tc-lens-event:not([data-tc-lens-event-template])')).at(-1);
  assert.ok(row.hasAttribute('data-tc-lens-event'), 'new message rows participate in validation');
  const start = row.querySelector('[name$="[startTime]"]');
  start.value = '00:30';
  const question = row.querySelector('[name$="[llm][question]"]');
  question.value = 'Reproduction LLM message';
  assert.equal(question.disabled, false);
  const entries = Array.from(new dom.window.FormData(question.form));
  assert.ok(entries.some(([name, value]) => name.endsWith('[llm][question]') && value === 'Reproduction LLM message'));
  start.value = '';
  const invalid = new dom.window.Event('submit', { bubbles: true, cancelable: true });
  question.form.dispatchEvent(invalid);
  assert.ok(invalid.defaultPrevented, 'missing time stops Save Course instead of dropping the row');
  start.value = '00:30';
  question.value = '';
  const empty = new dom.window.Event('submit', { bubbles: true, cancelable: true });
  question.form.dispatchEvent(empty);
  assert.ok(empty.defaultPrevented, 'missing LLM content stops Save Course');
  question.value = 'Reproduction LLM message';
  const valid = new dom.window.Event('submit', { bubbles: true, cancelable: true });
  question.form.dispatchEvent(valid);
  assert.equal(valid.defaultPrevented, false, 'complete LLM message can be saved');
  console.log('New LLM rows submit their content; missing time/content block save; valid rows pass.');
} finally { dom.window.close(); }
