const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const template = fs.readFileSync(path.join(__dirname, 'magazine-issue.html'), 'utf8');
const styles = fs.readFileSync(path.join(__dirname, 'magazine-issue.scss'), 'utf8');

assert.match(template, /magazine-issue__title-image-frame/);
assert.match(styles, /\.magazine-issue__title-image-frame[\s\S]*width:\s*min\(600px,\s*100%\)/);
assert.match(styles, /\.magazine-issue__title-image-frame[\s\S]*aspect-ratio:\s*600\s*\/\s*160/);
assert.match(styles, /\.magazine-issue__title-image[\s\S]*max-width:\s*100%/);
assert.match(styles, /\.magazine-issue__title-image[\s\S]*max-height:\s*100%/);
