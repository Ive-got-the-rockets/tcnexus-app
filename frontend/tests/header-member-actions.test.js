const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const template = fs.readFileSync(path.join(root, 'src/app/app.html'), 'utf8');
const component = fs.readFileSync(path.join(root, 'src/app/app.ts'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'src/app/app.scss'), 'utf8');

assert.match(template, /<button type="button" class="site-header__nav-button" \(click\)="openPricing\(\)"[^>]*>Pricing<\/button>/, 'Pricing is available beside Store and opens the plans modal.');
assert.match(template, /@if \(visitor\.isRegistered\(\)\) \{[\s\S]*site-header__profile-image/, 'Only signed-in members see the profile avatar.');
assert.match(template, /@else \{[\s\S]*\(click\)="openCreateProfile\(\)"[^>]*>Join<\/button>[\s\S]*\(click\)="openLogin\(\)"[^>]*>Log In<\/button>/, 'Visitors receive distinct Join and Log In actions.');
assert.match(component, /protected openPricing\(\): void \{\s*this\.authModal\.open\('paid'\);\s*\}/, 'Pricing opens the existing paid membership plans flow.');
assert.match(styles, /\.site-header__guest-actions\s*\{[\s\S]*?display:\s*flex/, 'Visitor actions retain a grouped responsive header layout.');
assert.match(styles, /\.site-header__guest-action[\s\S]*?color:\s*var\(--paper\)/, 'Visitor actions use the same paper color as header navigation.');
assert.match(styles, /\.site-header__guest-action[\s\S]*?font-weight:\s*200\s*!important/, 'Visitor action buttons override the global button weight with the header weight.');
assert.match(styles, /\.site-header__nav-button[\s\S]*?font-weight:\s*200\s*!important/, 'Pricing overrides the global button weight with the header weight.');
assert.match(styles, /\.site-header__guest-action[\s\S]*?&::after[\s\S]*?transform:\s*scaleX\(0\)[\s\S]*?&:hover,[\s\S]*?transform:\s*scaleX\(1\)/, 'Visitor actions use the same underline hover treatment as header navigation.');
assert.doesNotMatch(styles, /\.site-header__guest-action--join\s*\{[\s\S]*?color:\s*var\(--signal\)/, 'Join does not introduce the unused green accent.');
assert.match(styles, /\.site-header__menu\s*\{[\s\S]*?background:\s*color-mix\(in srgb, var\(--ink-raised\) 50%, transparent\);[\s\S]*?border:\s*0;/,
  'The profile menu uses a flat 50% opaque background without an outline.');
assert.match(styles, /\.site-header__menu\s*\{[^}]*box-shadow:\s*none;/,
  'The profile menu remains flat against the header without a drop shadow.');
assert.match(styles, /\.site-header__menu\s*\{[^}]*padding:\s*0\.3rem\s+0;/,
  'The profile-menu background keeps its left and right spacing even.');
assert.doesNotMatch(styles, /\.site-header__menu\s*\{[^}]*background:\s*linear-gradient/,
  'The profile-menu background is flat rather than a gradient.');

console.log('header member action contract passes');
