const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const template = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.html'), 'utf8');
const component = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.ts'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.scss'), 'utf8');

assert.match(component, /passwordRecovery = signal\(false\)/,
  'login UI can enter a local password-recovery state without calling an email endpoint');
assert.match(template, /Forgot your password\?/, 'login presents the recovery action beneath its submit button');
assert.match(template, /\(click\)="openPasswordRecovery\(\)"/, 'the recovery action opens the local recovery state');
assert.match(template, /passwordRecovery\(\) \? 'Reset Password' : 'Log In'/,
  'recovery identifies the modal as Reset Password while normal login retains its title');
assert.match(template, /Send reset link/, 'recovery changes the login button copy to send the confirmation email');
assert.match(template, /Sending…/, 'recovery shows sending progress in the submit button');
assert.match(component, /requestPasswordReset\(email\)/, 'recovery submits the account email to the reset endpoint');
assert.match(component, /recoveryFlow/, 'the modal keeps the recovery flow while the email link is being confirmed');
assert.match(component, /passwordResetStatus/, 'the modal polls for confirmation of the email link');
assert.match(component, /passwordlessResetLogin/, 'the modal completes sign-in without asking for the temporary password');
assert.match(component, /scheduleSuccessClose\(6000\)/, 'the post-recovery security notice remains visible for six seconds');
assert.match(component, /accessService\.login\(email, password\)\.subscribe\(\{[\s\S]*?scheduleSuccessClose\(6000\)/,
  'a regular login keeps the same security notice visible for six seconds');
assert.match(template, /And come back here\./, 'the waiting state tells the member to return to this tab');
assert.match(template, /Awaiting link confirmation/, 'the waiting state is shown before the email link is opened');
assert.match(template, /auth-modal__spinner/, 'the waiting state shows active confirmation progress');
assert.match(template, /Link Received/, 'the Login action is enabled after confirmation');
const recoveryBranch = template.slice(template.indexOf('@if (recoveryFlow())'), template.indexOf('@else {', template.indexOf('@if (recoveryFlow())')));
assert.match(recoveryBranch, /auth-modal__recovery-state/, 'recovery has a dedicated confirmation state');
assert.doesNotMatch(recoveryBranch, /auth-modal__input|auth-modal__password-row/, 'waiting and verified recovery states do not show credential fields');
assert.match(styles, /auth-modal__recovery-status\s*\{[^}]*justify-content:\s*center/, 'recovery status is centered in the modal');
assert.match(component, /Email does not exist\. try again\./, 'recovery shows the requested missing-email message');
assert.match(template, /\(click\)="passwordRecovery\(\) \? submitPasswordReset\(\) : null"/,
  'the reset button directly submits its recovery request rather than relying on form submission');
assert.match(template, /auth-modal__password-row/, 'the password field remains mounted long enough to animate away');
assert.match(styles, /\.auth-modal--login\.is-password-recovery/, 'the real login modal owns the recovery motion styles');
const recoveryStyles = styles.slice(styles.indexOf('.auth-modal--login form'), styles.indexOf('.auth-modal__spinner'));
assert.match(recoveryStyles, /ease-in-out/, 'password-recovery movement uses an ease-in-out curve');
assert.doesNotMatch(recoveryStyles, /cubic-bezier/, 'password-recovery movement does not use mismatched easing curves');
assert.match(styles, /\.auth-modal--login\.is-password-recovery \.auth-modal__error\s*\{[^}]*color:\s*#(?:e|f)[0-9a-f]{5}/i,
  'a missing reset email is visibly shown in red beneath the email field');
assert.match(styles, /\.auth-modal--login\.is-password-recovery \.auth-modal__error\s*\{[^}]*transform:\s*translateY\(32px\)/i,
  'a missing reset email is moved below the email input instead of sitting behind it');

console.log('Password recovery UI contract passes');
