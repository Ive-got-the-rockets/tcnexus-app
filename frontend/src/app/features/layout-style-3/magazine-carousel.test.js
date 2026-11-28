const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const source = fs.readFileSync(path.join(__dirname, 'layout-style-3.ts'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, 'layout-style-3.html'), 'utf8');
const styles = fs.readFileSync(path.join(__dirname, 'layout-style-3.scss'), 'utf8');
const header = fs.readFileSync(path.join(root, 'app.html'), 'utf8');
const routes = fs.readFileSync(path.join(root, 'app.routes.ts'), 'utf8');

assert.match(header, /routerLink="\/magazine"[^>]*>Magazine<\/a>/,
  'the header must link visitors to the dedicated Magazine landing page');
assert.match(routes, /\{ path: 'magazine', component: LayoutStyle3Page, data: \{ landingMode: 'magazine' \} \}/,
  'the Magazine header route must use the dedicated Magazine-only landing mode');
assert.match(source, /MagazineService\)\.list\(\)\.subscribe[\s\S]*?magazineIssues\.set\(issues\)/,
  'the landing page must load magazine issues from the configured backend');
assert.match(template, /id="magazine"[\s\S]*?The Magazine Issues/,
  'the magazine carousel must follow Platform Courses and expose its heading');
assert.match(template, /@if \(magazineOnly\(\)\)[\s\S]*?class="style-featured__background magazine-featured__background"[\s\S]*?class="style-featured magazine-featured"[\s\S]*?style-featured__meta[\s\S]*?style-featured__description[\s\S]*?style-featured__actions[\s\S]*?magazineFeaturedItems\(\)/,
  'the Magazine-only landing route must reuse the landing page feature-slider structure with Magazine Issues as its only slides');
assert.match(template, /issue\.featureSliderImage \|\| issue\.expandedImage \|\| issue\.staticImage/,
  'the Magazine feature slider must prefer its dedicated 8:3 artwork while retaining a card-art fallback');
assert.match(styles, /\.style-page--magazine-only > \.style-featured-pagination:not\(\.magazine-featured__pagination\),[\s\S]*?\.style-page--magazine-only \.style-row:not\(\.style-row--magazine\)\s*\{[\s\S]*?display:\s*none;/,
  'the Magazine-only route must hide every non-Magazine carousel while retaining its Magazine carousel');
assert.doesNotMatch(styles, /\.magazine-featured\s*\{/,
  'the Magazine feature must not introduce a separate hero layout instead of the shared landing slider.');
assert.match(template, /@for \(issue of magazineIssues\(\); track issue\.id\)/,
  'every magazine issue must render as a carousel card');
assert.match(template, /magazine-card__image--static[\s\S]*?issue\.staticImage/,
  'an issue with supplied artwork must render its static image');
assert.match(template, /magazine-card__image--expanded[\s\S]*?issue\.expandedImage/,
  'an issue with supplied artwork must render its expanded image');
assert.match(template, /magazine-card__title-image[\s\S]*?issue\.titleImage/,
  'expanded Crowd Strike artwork must render its title image above the insert');
assert.match(template, /magazine-card__description[\s\S]*?magazine-card__view[\s\S]*?>View<\/button>/,
  'expanded Crowd Strike artwork must include its insert and View button');
assert.match(template, /class="magazine-card__description"\s*\[innerHTML\]="issue\.cardDescription \|\| issue\.description"/,
  'expanded Magazine cards must render the backend Description rich text so editor bullets are retained');
assert.match(template, /@if \(issue\.description\) \{[\s\S]*?@if \(issue\.staticImage\)[\s\S]*?@if \(issue\.expandedImage\)/,
  'an Issue Description must render in the expanded card even when local artwork has not been selected');
assert.match(styles, /\.magazine-card\s*\{[\s\S]*?width:\s*280px;[\s\S]*?height:\s*420px;/,
  'magazine covers must retain the requested 280 by 420 dimensions');
assert.match(styles, /\.magazine-carousel__track\s*\{[\s\S]*?gap:\s*var\(--card-gap\);/,
  'the magazine carousel must use the standard carousel gap');
assert.match(styles, /\.magazine-card\s*\{[\s\S]*?border-radius:\s*var\(--card-radius\);/,
  'magazine covers must use the standard carousel corner radius');
assert.match(styles, /\.magazine-card:hover\s*\{[\s\S]*?width:\s*730px;/,
  'hovering a magazine cover must expand to the requested 730px width and push following cards');
assert.match(styles, /\.magazine-card:hover\s+\.magazine-card__image--expanded\s*\{[\s\S]*?opacity:\s*1;/,
  'the supplied expanded artwork must replace the static cover on hover');
assert.match(styles, /\.magazine-card__description\s*\{[\s\S]*?max-width:\s*350px;/,
  'the expanded Crowd Strike insert must stop at the marked 350px boundary');
assert.match(styles, /::ng-deep \.magazine-card__description :is\(ul, ol\)\s*\{[\s\S]*?padding-left:[\s\S]*?::ng-deep \.magazine-card__description ul\s*\{[\s\S]*?list-style:/,
  'expanded Magazine card descriptions must apply list styling outside Angular view encapsulation for editor bullet and numbered lists');
assert.match(styles, /::ng-deep \.magazine-card__description ul li::before\s*\{[\s\S]*?content:\s*'•';/,
  'expanded Magazine card descriptions must render an explicit visible bullet marker even when the global list reset removes native markers');
assert.match(styles, /\.magazine-card__view\s*\{[^}]*?width:\s*86px;[^}]*?min-width:\s*86px;[^}]*?height:\s*40px;/,
  'the Crowd Strike View control must match the featured Play button dimensions');
assert.match(styles, /\.magazine-card__view\s*\{[^}]*?border-radius:\s*var\(--button-radius\);/,
  'the Crowd Strike View control must use the featured Play button corner shape');
assert.match(styles, /\.magazine-card__view\s*\{[^}]*?font:\s*700 13px\/1 var\(--font-mono\);/,
  'the Crowd Strike View label must use a 13px font');
assert.match(styles, /--magazine-heading-offset:\s*calc\(var\(--carousel-headroom\) - 41px\);/,
  'the Magazine row must account for the carousel track headroom before applying its visual gap');
assert.match(styles, /\.style-row--magazine\s*\{[\s\S]*?margin-top:\s*calc\(80px - var\(--magazine-heading-offset\)\);/,
  'the Magazine carousel must sit visually 80px below whichever carousel precedes it');
assert.match(styles, /\.style-page:not\(\.style-page--trading-only\)[\s\S]*?\.style-row--platform:not\(:has\(\+ \.style-row--magazine\)\)/,
  'Platform must only reserve its final-row expansion area when Magazine is not below it');
assert.doesNotMatch(styles, /:not\(\.magazine-card__view\)/,
  'the Crowd Strike View control must retain the shared button static and hover states');

console.log('magazine carousel contracts pass');
