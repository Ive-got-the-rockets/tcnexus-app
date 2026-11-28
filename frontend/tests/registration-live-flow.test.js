const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.ts'), 'utf8');
const template = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.html'), 'utf8');

assert.doesNotMatch(source, /animationTestMode|previewTimers|Simulate creation/, 'The live registration flow contains no frontend test-mode simulation.');
assert.doesNotMatch(template, /novalidate/, 'The Join form uses normal browser validation.');
assert.match(source, /protected revealMembership\(event: Event\): void \{[\s\S]*?form\.reportValidity\(\)/, 'The Join flow validates the actual form before submission.');
assert.match(source, /this\.accessService\.register\(email\)\.subscribe\(/, 'The Join flow creates the profile through the live registration API.');
assert.match(source, /next:\s*\(\)\s*=>\s*\{[\s\S]*?this\.membershipRevealed\.set\(true\)/, 'The membership offer appears only after successful registration.');

console.log('registration live-flow contract passes');
