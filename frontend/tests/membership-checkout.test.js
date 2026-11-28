const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appRoot = path.join(__dirname, '..', 'src', 'app');
const checkoutRoot = path.join(appRoot, 'features', 'checkout');
const checkoutSourcePath = path.join(checkoutRoot, 'membership-checkout.ts');
const checkoutTemplatePath = path.join(checkoutRoot, 'membership-checkout.html');
const checkoutStylesPath = path.join(checkoutRoot, 'membership-checkout.scss');
const routes = fs.readFileSync(path.join(appRoot, 'app.routes.ts'), 'utf8');
const appSource = fs.readFileSync(path.join(appRoot, 'app.ts'), 'utf8');
const modalSource = fs.readFileSync(path.join(appRoot, 'features', 'auth', 'register-modal.ts'), 'utf8');
const modalTemplate = fs.readFileSync(path.join(appRoot, 'features', 'auth', 'register-modal.html'), 'utf8');

assert.equal(fs.existsSync(checkoutSourcePath), true, 'A dedicated checkout page component exists.');

const checkoutSource = fs.readFileSync(checkoutSourcePath, 'utf8');

assert.match(routes, /\{ path: 'checkout', component: MembershipCheckoutPage \}/, 'The checkout page is registered at /checkout.');
assert.match(checkoutSource, /queryParamMap/, 'The checkout reads its selection from the URL.');
assert.match(checkoutSource, /plan/, 'The checkout accepts a plan choice.');
assert.match(checkoutSource, /billing/, 'The checkout accepts a billing-period choice.');
assert.match(appSource, /checkoutRoute/, 'Small-screen routing keeps checkout on its own page.');
assert.match(checkoutSource, /visibleTiers/, 'Only visible membership tiers can be purchased.');
assert.match(checkoutSource, /selectedPlan/, 'The selected tier is derived from the requested plan.');
assert.match(checkoutSource, /annualPrice/, 'Annual billing uses the site pricing rule.');
assert.match(checkoutSource, /syncSelectedPlanName/, 'An invalid plan is normalized to the first visible tier.');

assert.equal(fs.existsSync(checkoutTemplatePath), true, 'The checkout page has an external accessible template.');
assert.equal(fs.existsSync(checkoutStylesPath), true, 'The checkout page has local responsive styling.');

const template = fs.readFileSync(checkoutTemplatePath, 'utf8');
const styles = fs.readFileSync(checkoutStylesPath, 'utf8');

assert.match(template, /Membership review/, 'The left flow begins with the selected membership review.');
assert.match(template, /name="firstName"[^>]*placeholder="First name"/, 'First-name input includes clear placeholder copy.');
assert.match(template, /name="lastName"[^>]*placeholder="Last name"/, 'Last-name input includes clear placeholder copy.');
assert.doesNotMatch(template, /Contact details/, 'The Veritas-style checkout does not use an extra contact-details section.');
assert.doesNotMatch(template, /Shipping/, 'Membership checkout does not expose shipping UI.');
assert.doesNotMatch(template, /membership-checkout__benefits/, 'The summary remains a concise order total, not a benefits card.');
assert.match(template, /Account details/, 'Account fields are clearly grouped.');
assert.match(template, /Stripe Payment Element/, 'The payment boundary is explicit before Stripe is connected.');
assert.match(template, /disabled/, 'Payment cannot be attempted before Stripe is configured.');
assert.match(template, /Pay \{\{ settings\(\)\.pricing\.currency \}\}\{\{ billedToday\(\) \}\}/, 'The final checkout action names the amount to pay instead of suggesting another step.');
assert.doesNotMatch(template, /Continue to payment/, 'Checkout is already the final payment page.');
assert.match(template, /Order summary/, 'The selected membership is summarized in the Veritas-style order pane.');
assert.match(styles, /grid-template-columns:\s*minmax\(0, 1fr\) 450px/, 'The desktop checkout uses the Veritas split shell.');
assert.match(styles, /min-height:\s*100svh/, 'The desktop shell and summary fill the viewport.');
assert.match(styles, /border-left:\s*1px solid/, 'The summary is separated by a vertical hairline.');
assert.match(styles, /font-family:\s*var\(--font-body\)/, 'Checkout typography explicitly uses the TC Nexus Barlow body face.');
assert.match(styles, /\.membership-checkout__field-grid label\s*\{[^}]*color:\s*#f0eeea[^}]*font-size:\s*10px/, 'Field labels use the specified 10px off-white treatment.');
assert.match(styles, /\.membership-checkout input\s*\{[^}]*color:\s*#f0eeea[^}]*font-size:\s*16px/, 'Input text uses the specified 16px off-white treatment.');
assert.match(styles, /input::placeholder\s*\{[^}]*color:\s*#f0eeea[^}]*opacity:\s*\.6/, 'Input placeholders use the same off-white at 60% opacity.');
assert.match(styles, /input::placeholder\s*\{[^}]*font-weight:\s*300/, 'Placeholder copy uses the requested Barlow 300 weight.');
assert.match(styles, /\.membership-checkout input\s*\{[^}]*border-bottom:\s*1px solid rgba\(255, 241, 216, \.15\)/, 'Input underlines use the faint section-divider treatment.');
assert.match(styles, /\.membership-checkout__section\s*\{[^}]*border-top:\s*1px solid rgba\(240, 238, 234, \.6\)/, 'Section dividers use the stronger former input-underline treatment.');
assert.match(styles, /\.membership-checkout h2\s*\{[^}]*color:\s*#f0eeea[^}]*font-size:\s*64px/, 'Section titles use the specified 64px off-white treatment.');
for (const selector of ['membership-checkout__summary-label', 'membership-checkout__totals', 'membership-checkout__total p', 'membership-checkout__total strong', 'membership-checkout__summary-action button', 'membership-checkout__summary-action p']) {
  assert.match(styles, new RegExp(`\\.${selector.replaceAll('__', '__')}\\s*\\{[^}]*color:\\s*#f0eeea`), `${selector} uses the unified order-summary type color.`);
}
for (const selector of ['membership-checkout__review-row h3', 'membership-checkout__review-row h3 \\+ p', 'membership-checkout__review-row > p', 'membership-checkout__review-row > p span']) {
  assert.match(styles, new RegExp(`\\.${selector}\\s*\\{[^}]*color:\\s*#f0eeea`), `${selector} uses the unified membership-review type color.`);
}
assert.match(styles, /\.membership-checkout__review-row h3\s*\{[^}]*font-size:\s*20px/, 'Membership name is 20px.');
assert.match(styles, /\.membership-checkout__review-row h3 \+ p\s*\{[^}]*font-size:\s*16px/, 'Membership description is 16px.');
assert.match(styles, /\.membership-checkout__review-row > p\s*\{[^}]*font-size:\s*25px/, 'Membership price is 25px.');
assert.match(styles, /\.membership-checkout__summary-action button\s*\{[^}]*font-size:\s*20px/, 'The final Pay action uses a 20px label.');
assert.match(styles, /@media \(max-width:\s*900px\)/, 'The checkout stacks cleanly on small screens.');
assert.match(styles, /\.membership-checkout__back\s*\{[^}]*margin-top:\s*120px;/, 'The back link clears the 110px fixed site header and remains hoverable.');
assert.match(styles, /\.membership-checkout__back\s*\{[^}]*color:\s*#00cce6[^}]*opacity:\s*\.75/, 'The back link uses cyan at 75% opacity.');
assert.match(styles, /\.membership-checkout__back:hover,\s*\.membership-checkout__back:focus-visible\s*\{[^}]*color:\s*#00cce6[^}]*opacity:\s*1/, 'The back link returns to full cyan on hover or keyboard focus.');
assert.doesNotMatch(styles, /\.membership-checkout__review-row\s*\{[^}]*border-bottom:/, 'The membership row has no extra line beneath it.');

assert.match(modalSource, /private readonly router = inject\(Router\)/, 'The Plans popup can navigate to checkout.');
assert.match(modalSource, /openCheckout\(tier: MembershipTierSettings\)/, 'The selected membership tier is passed to checkout.');
assert.match(modalSource, /navigate\(\['\/checkout'\], \{\s*queryParams:/s, 'Checkout navigation preserves plan details in the URL.');
assert.match(modalTemplate, /\(click\)="openCheckout\(tier\)"/, 'Each Plans popup tier button opens checkout.');

console.log('membership checkout route contract passes');
