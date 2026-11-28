const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const authRoot = path.join(__dirname, '..', 'src', 'app', 'features', 'auth');
const template = fs.readFileSync(path.join(authRoot, 'register-modal.html'), 'utf8');
const styles = fs.readFileSync(path.join(authRoot, 'register-modal.scss'), 'utf8');

assert.match(
  template,
  /class="auth-modal__price-digit-window"[\s\S]*?animate\.enter="auth-modal__price-digit--enter"[\s\S]*?animate\.leave="auth-modal__price-digit--leave"/,
  'Billing changes render each price digit inside a rolling window with Live-clock enter and leave hooks.',
);
assert.match(
  template,
  /track displayDigit \+ '-' \+ priceVersion\(\)/,
  'A billing change replaces each visible digit so the rolling transition always runs.',
);
assert.match(
  styles,
  /\.auth-modal__price-digit-window\s*\{[^}]*overflow:\s*hidden;/,
  'Each price digit has a clipped window like the Live clock.',
);
assert.match(
  styles,
  /\.auth-modal__price-digit--enter\s*\{[^}]*animation:\s*pricing-digit-enter 0\.7s ease-in-out both;/,
  'Incoming price digits use the longer eased billing transition.',
);
assert.match(
  styles,
  /@keyframes pricing-digit-leave\s*\{[\s\S]*?translateY\(120%\)/,
  'Outgoing price digits roll downward like the Live clock.',
);
assert.match(
  styles,
  /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.auth-modal__price-digit\s*\{[\s\S]*?animation-duration:\s*0\.01ms;/,
  'The price transition respects reduced-motion preferences.',
);

console.log('paid membership price animation contract passes');
