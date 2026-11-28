const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const styles = fs.readFileSync(path.join(__dirname, '..', 'src/styles.scss'), 'utf8');

assert.match(
  styles,
  /\.player-wrap \.tcn-progress\s*\{[\s\S]*?bottom:\s*34px;/,
  'The desktop player progress bar is positioned above the Trade Cheetah control label.'
);
assert.match(
  styles,
  /@media \(max-width: 600px\) and \(orientation: portrait\)\s*\{[\s\S]*?\.player-wrap \.tcn-progress\s*\{[\s\S]*?bottom:\s*34px;/,
  'The mobile player keeps the progress bar above the Trade Cheetah control label.'
);

console.log('lesson player progress layout contract passes');
