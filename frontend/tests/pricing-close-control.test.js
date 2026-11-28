const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const styles = fs.readFileSync(path.join(__dirname, '..', 'src/app/features/auth/register-modal.scss'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, '..', 'src/app/features/auth/register-modal.html'), 'utf8');

assert.match(styles, /\.auth-modal--paid \.auth-modal__close\s*\{[^}]*width:\s*44px/, 'The pricing close control has a 44px target.');
assert.match(styles, /\.auth-modal--paid \.auth-modal__close\s*\{[^}]*height:\s*44px/, 'The pricing close control has a 44px target.');
assert.match(styles, /\.auth-modal--paid \.auth-modal__close\s*\{[^}]*font-size:\s*2rem/, 'The pricing close glyph is easy to see.');
assert.match(styles, /\.auth-modal--paid \.auth-modal__close\s*\{[^}]*color:\s*#fff/, 'The pricing close glyph is high-contrast.');
assert.match(template, /class="auth-modal__close-glyph">\{\{ pricing\.close_label \}\}<\/span>/, 'The pricing close glyph can move independently from its hit area.');
assert.match(styles, /\.auth-modal--paid \.auth-modal__close\s*\{[^}]*border:\s*0[^}]*font-weight:\s*400/, 'The pricing close control has the requested clean treatment.');
assert.doesNotMatch(styles, /\.auth-modal--paid \.auth-modal__close\s*\{[^}]*transform:/, 'The pricing close hit area stays in place.');
assert.match(styles, /\.auth-modal--paid \.auth-modal__close-glyph\s*\{[^}]*transform:\s*translateY\(-2px\)/, 'Only the pricing close glyph moves upward by 2px.');
assert.match(styles, /\.auth-modal--paid \.auth-modal__close:hover[^}]*background:\s*#fff[^}]*color:\s*#030b0e/, 'The pricing close control has a clear hover state.');

console.log('pricing close control contract passes');
