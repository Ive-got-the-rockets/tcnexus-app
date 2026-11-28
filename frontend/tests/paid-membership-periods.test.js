const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const models = fs.readFileSync(path.join(root, 'src/app/core/models.ts'), 'utf8');
const settings = fs.readFileSync(path.join(root, 'src/app/core/registration-settings.ts'), 'utf8');
const modal = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.ts'), 'utf8');
const template = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.html'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'src/app/features/auth/register-modal.scss'), 'utf8');
const accessService = fs.readFileSync(path.join(root, 'src/app/core/access.service.ts'), 'utf8');
const authModalService = fs.readFileSync(path.join(root, 'src/app/core/auth-modal.service.ts'), 'utf8');

assert.match(models, /MembershipPeriodMonths = 1 \| 3 \| 6 \| 9 \| 12/, 'The public model supports the five membership periods.');
assert.match(models, /period_discounts/, 'The public model includes period discounts.');
assert.match(settings, /period_discounts:\s*\{\s*3:\s*5,\s*6:\s*10,\s*9:\s*14,\s*12:\s*20\s*\}/, 'Frontend defaults match the approved discounts.');
assert.match(settings, /export function periodPrice\(/, 'Pricing uses one shared billed-period calculation.');
assert.match(modal, /protected readonly billingPeriodMonths = signal<MembershipPeriodMonths>\(1\)/, 'The plans popup starts on one-month billing.');
assert.match(modal, /protected setBillingPeriod\(months: MembershipPeriodMonths\)/, 'The plans popup can select a billing period.');
assert.match(template, /class="auth-modal__billing"[\s\S]*>Monthly<\/button>[\s\S]*>3 Months<\/button>[\s\S]*>6 Months<\/button>[\s\S]*>9 Months<\/button>[\s\S]*>Annual/, 'One billing pill contains every membership period in order.');
assert.match(template, /auth-modal__paid-heading[\s\S]*<\/div>\s*<div class="auth-modal__billing-wrap">\s*<div class="auth-modal__billing"/, 'The billing pill is placed after the heading, above the cards.');
assert.doesNotMatch(template, /auth-modal__period-billing/, 'There is no second period selector.');
assert.match(template, /Billed every \{\{ billingIntervalLabel\(\) \}\} · save/, 'Non-monthly selections state their billing interval below the price.');
assert.match(template, /billingPeriodMonths\(\) === 1 && pricing\.show_monthly_year_total/, 'Monthly plans honor the yearly-total display setting.');
assert.match(template, /billingPeriodMonths\(\) === 12 && pricing\.show_annual_year_total/, 'Annual plans honor the yearly-total display setting.');
assert.match(template, /paid per year/, 'Monthly plans display the yearly total below their price.');
assert.match(modal, /protected monthlyYearTotal\(monthly: number\): number/, 'The popup calculates the monthly yearly total from the base monthly price.');
assert.match(modal, /protected annualYearTotal\(monthly: number\): number/, 'The popup calculates the annual billed total from the base monthly price.');
assert.doesNotMatch(styles, /\.auth-modal__period-billing/, 'The removed secondary selector has no remaining styling.');
assert.match(styles, /\.auth-modal__billing\s*\{[^}]*margin:\s*1\.5rem auto 20px/, 'The billing pill is centered with 20px below it before the plan cards.');
assert.match(template, /class="auth-modal__billing-wrap"/, 'The billing pill has a dedicated spacing wrapper.');
assert.match(styles, /\.auth-modal__billing-wrap\s*\{[^}]*padding-bottom:\s*15px/, 'The selector has 15px of padding beneath it.');
assert.match(accessService, /refreshRegistrationSettings\(\): void/, 'The frontend can refresh public popup settings after an admin update.');
assert.match(authModalService, /this\.accessService\.refreshRegistrationSettings\(\)/, 'Opening a popup refreshes its backend-managed plan settings.');

console.log('paid membership period contract passes');
