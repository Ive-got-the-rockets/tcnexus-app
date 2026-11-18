const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { JSDOM } = createRequire(path.resolve('frontend/package.json'))('jsdom');
const script = fs.readFileSync(process.env.BUILDER_SCRIPT || path.join(__dirname, '../assets/course-builder.js'), 'utf8');
const start = script.indexOf('    function syncTimelinePayload(row)');
const end = script.indexOf('    function wireTimelineType(row)', start);
const dom = new JSDOM(`<form><div data-tc-lens-event><select name="event[messageType]"><option value="llm">LLM</option><option value="trade">Trade</option></select><div data-tc-lens-payload><div data-tc-lens-payload-panel="llm"><textarea name="event[llm][question]">Question</textarea></div><div data-tc-lens-payload-panel="trade"><input type="number" min="1" step="1" name="event[trade][legs][0][quantity]" value="0"><input name="original-readonly" readonly value="preserved"></div></div></div></form>`, {runScripts:'outside-only'});
try {
 dom.window.eval(script.slice(start,end));
 const d=dom.window.document, row=d.querySelector('[data-tc-lens-event]'), form=d.querySelector('form'), quantity=d.querySelector('input[type="number"]'), type=d.querySelector('select');
 dom.window.syncTimelinePayload(row);
 assert.equal(form.checkValidity(),true,'inactive quantity 0 must not prevent saving unrelated show links');
 assert.equal(new dom.window.FormData(form).get(quantity.name),'0','inactive data must remain submitted rather than be erased');
 type.value='trade';dom.window.syncTimelinePayload(row);
 assert.equal(quantity.readOnly,false,'active trade fields must be editable again');
 assert.equal(form.checkValidity(),false,'active trade quantity 0 must still fail validation');
 quantity.value='1';assert.equal(form.checkValidity(),true);
 assert.equal(d.querySelector('[name="original-readonly"]').readOnly,true,'existing read-only fields must stay read-only');
 console.log('Hidden inactive trade fields do not block Save; values survive; active trade validation remains enforced.');
} finally {dom.window.close();}
