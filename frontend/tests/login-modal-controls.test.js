const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const template = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.html'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.scss'), 'utf8');

assert.match(template, /class="auth-modal__close"[^>]*\[class\.auth-modal__close--login\]="authModal\.mode\(\) === 'login'"/, 'The login close control can receive the shared close treatment.');
assert.match(template, /\[class\.auth-modal--login\]="authModal\.mode\(\) === 'login'"/, 'The Login popup has its own panel treatment.');
assert.match(template, /<button type="submit" class="auth-modal__submit auth-modal__login-submit"/, 'The login submit button has a dedicated action-button treatment.');
assert.match(styles, /\.auth-modal__login-submit\s*\{[^}]*min-height:\s*46px[^}]*background:\s*rgba\(51, 55, 61, 0\.4\)[^}]*color:\s*var\(--paper\)/, 'The login action uses the established dark action-button style.');
assert.match(styles, /\.auth-modal__close--login\s*\{[^}]*width:\s*44px/, 'The login close control matches the visible Pricing close target.');
assert.match(styles, /\.auth-modal__close--login\s*\{[^}]*height:\s*44px/, 'The login close control matches the visible Pricing close target.');
assert.match(styles, /\.auth-modal__close--login\s*\{[^}]*border:\s*0/, 'The login close control is borderless.');
assert.match(styles, /\.auth-modal__close--login\s*\{[^}]*color:\s*#fff/, 'The login close control is high contrast.');
assert.match(styles, /\.auth-modal__close--login\s*\{[\s\S]*?svg\s*\{[^}]*width:\s*28\.5px[^}]*height:\s*28\.5px[^}]*transform:\s*translateY\(0\)/, 'The Login close glyph is 5% smaller and moved down 2px from its previous position.');
assert.match(styles, /\.auth-modal--login\s*\{[^}]*border:\s*1px solid #294046[^}]*border-radius:\s*12px[^}]*background:\s*rgba\(3, 11, 14, 0\.7\)/, 'The Login popup uses the Join popup border with a 70% opaque background.');
assert.match(styles, /\.auth-modal--login \.auth-modal__input:focus\s*\{[^}]*border-color:\s*#fff;/, 'Focused Login fields highlight white rather than the site signal color.');

console.log('login modal control contract passes');
