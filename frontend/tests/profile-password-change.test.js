const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'src/app/features/auth/profile.html'), 'utf8');
const component = fs.readFileSync(path.join(root, 'src/app/features/auth/profile.ts'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'src/app/features/auth/profile.scss'), 'utf8');
const access = fs.readFileSync(path.join(root, 'src/app/core/access.service.ts'), 'utf8');

assert.match(page, /Change Password/, 'the profile menu exposes Change Password');
assert.match(page, /profile__avatar-trigger/, 'the profile image opens the avatar chooser');
assert.match(page, /profile__avatar-dialog/, 'avatar choices and upload are moved into a popup');
assert.match(page, /profile__password-dialog/, 'password change uses an in-app modal');
assert.match(page, /Auto generate/, 'the password modal includes Auto generate');
assert.match(page, /profile__strength/, 'the password modal displays strength bars');
assert.doesNotMatch(page.slice(0, page.indexOf('<main')), /Profile photo/, 'the sidebar no longer contains the old Profile photo section');
assert.match(component, /changeProfilePassword/, 'the modal submits through the authenticated password API');
assert.match(access, /profile\/change-password/, 'the frontend has a dedicated password-change request');
assert.match(styles, /#00cce6/, 'strength feedback retains the TC Nexus cyan');

console.log('Profile password-change UI contract passes');
