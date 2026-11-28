const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const styles = fs.readFileSync(path.join(__dirname, 'layout-style-3.scss'), 'utf8');

assert.match(
  styles,
  /\.style-card:has\(\.style-card__art:hover,\s*\.style-card__details:hover\)/,
  'Card expansion must remain active while the pointer moves from artwork into the details controls.',
);
assert.match(
  styles,
  /transform:\s*translateY\(-8px\) scale\(1\.3\);/,
  'Desktop carousel cards must expand to 130 percent on hover.',
);
assert.match(
  styles,
  /@media \(max-width: 800px\)[\s\S]*?transform:\s*translateY\(-30px\) scale\(1\.3\);/,
  'The mobile carousel override must retain the same 130 percent expansion.',
);

console.log('card hover trigger contract passes');
