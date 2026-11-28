const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appRoot = path.join(__dirname, '..', '..');
const componentPath = path.join(__dirname, 'magazine-issue.ts');
const templatePath = path.join(__dirname, 'magazine-issue.html');
const stylePath = path.join(__dirname, 'magazine-issue.scss');
const component = fs.existsSync(componentPath) ? fs.readFileSync(componentPath, 'utf8') : '';
const template = fs.existsSync(templatePath) ? fs.readFileSync(templatePath, 'utf8') : '';
const styles = fs.existsSync(stylePath) ? fs.readFileSync(stylePath, 'utf8') : '';
const routes = fs.readFileSync(path.join(appRoot, 'app.routes.ts'), 'utf8');
const carousel = fs.readFileSync(path.join(appRoot, 'features', 'layout-style-3', 'layout-style-3.html'), 'utf8');
const carouselSource = fs.readFileSync(path.join(appRoot, 'features', 'layout-style-3', 'layout-style-3.ts'), 'utf8');

assert.match(routes, /path: 'magazine\/:slug', component: MagazineIssuePage/,
  'the app must expose a Magazine issue route');
assert.match(component, /selector: 'app-magazine-issue'/,
  'Magazine issues must use a dedicated public page component');
assert.match(template, /magazine-issue__hero[\s\S]*?background-image/,
  'the issue page must render a large cover-image hero');
assert.match(template, /magazine-issue__content[\s\S]*?magazine-issue__body/,
  'the issue page must retain the single-page left content and right list layout');
assert.match(template, /<h2[^>]*>Articles<\/h2>[\s\S]*?@for \(article of issue\.articles/,
  'the issue page must replace lessons with an Articles list');
assert.match(styles, /\.magazine-issue__hero\s*\{[\s\S]*?position:\s*sticky;/,
  'the issue cover panel must retain the existing sticky single-page hero treatment');
assert.match(styles, /\.magazine-issue__hero\s*\{[\s\S]*?min-height:\s*100dvh;/,
  'the Issue hero background must cover the full browser viewport');
assert.match(styles, /\.magazine-issue__body\s*\{[\s\S]*?margin-left:\s*auto;/,
  'the Articles panel must retain the right-side single-page alignment');
assert.match(carouselSource, /inject\(MagazineService\)\.list\(\)\.subscribe/,
  'the Magazine carousel must load public Issue routes from the backend');
assert.match(carousel, /\(click\)="openMagazineIssue\(issue\)"/,
  'clicking the issue cover must open its issue page');
assert.match(carousel, /\(click\)="openMagazineIssue\(issue, \$event\)"/,
  'the View button must open the same issue page without triggering the card twice');
assert.match(template, /class="magazine-issue__article-modal"[\s\S]*?role="dialog"[\s\S]*?aria-modal="true"/s,
  'selecting an Article must open an accessible modal rather than inline content');
assert.match(component, /protected readonly selectedArticle = signal<MagazineArticle \| null>\(null\)/,
  'the page must retain the selected Article as modal state');
assert.match(styles, /\.magazine-issue__article-sheet\s*\{[\s\S]*?width:\s*min\(1000px, calc\(100vw - 2rem\)\);/s,
  'the Article modal must cap at 1000px wide');
assert.match(styles, /\.magazine-issue__article-modal-hero\s*\{[\s\S]*?aspect-ratio:\s*16\s*\/\s*9;/s,
  'the Article modal hero must retain its 16 by 9 image ratio');
assert.match(template, /magazine-issue__article-hero-copy[\s\S]*?\{\{ article\.title \}\}[\s\S]*?article\.subtitle/s,
  'the Article title and Sub Title must sit over the lower hero image');
assert.match(template, /magazine-issue__article-hero-copy[\s\S]*?<h1>\{\{ article\.title \}\}<\/h1>[\s\S]*?article\.subtitle[\s\S]*?Author:\s*\{\{ article\.author \}\}/s,
  'the Article modal must use an H1 and place Author beneath its Sub Title');
assert.match(styles, /\.magazine-issue__article-hero-copy h1\s*\{[\s\S]*?45px/s,
  'the Article modal H1 must use the requested 45px desktop size');
assert.match(styles, /\.magazine-issue__article-subtitle\s*\{[\s\S]*?25px/s,
  'the Article modal Sub Title must use the requested 25px desktop size');
assert.match(styles, /\.magazine-issue__article-hero-copy \.magazine-issue__article-meta\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?right:\s*0;[\s\S]*?bottom:\s*0;/s,
  'the Article modal Author must sit at the lower right of its hero image');
assert.match(styles, /\.magazine-issue__article-body\s*\{[\s\S]*?display:\s*flow-root;/s,
  'the Article body must contain floated editor images without breaking following content');
assert.match(styles, /\.magazine-issue__article-body img\s*\{[\s\S]*?max-width:\s*100%;[\s\S]*?height:\s*auto;/s,
  'editor images must scale within the Article modal');
assert.match(styles, /\.magazine-issue__article-body \.alignleft[\s\S]*?float:\s*left;[\s\S]*?\.magazine-issue__article-body \.alignright[\s\S]*?float:\s*right;/s,
  'left and right aligned editor images must preserve WordPress text wrapping');
assert.match(template, /Issue \{\{ issue\.number \}\}/,
  'the Issue hero must display its ordered Issue Number');
assert.match(template, /magazine-issue__author-heading">Author<\/p>[\s\S]*?magazine-issue__author-image[\s\S]*?author\.firstName[\s\S]*?author\.lastName/s,
  'the Issue details must show the Author heading, image, and stacked name');
assert.match(styles, /\.magazine-issue__author\s*\{[\s\S]*?display:\s*flex;/s,
  'the Issue Author details must align the portrait beside the stacked name');
assert.match(styles, /\.magazine-issue__article-hero-fade\s*\{[\s\S]*?linear-gradient\(0deg, rgba\(0, 0, 0, \.(?:8|9)/s,
  'the Article hero must fade to black from the bottom');
assert.match(styles, /::ng-deep \.magazine-issue__article-body p\s*\{[\s\S]*?margin:/s,
  'Article body paragraphs must retain visual separation from the backend editor');
assert.match(template, /magazine-issue__article-copy[\s\S]*?article\.title[\s\S]*?article\.subtitle[\s\S]*?article\.author/s,
  'each public Article list row must show its title, Sub Title, and Author');
assert.match(styles, /\.magazine-issue__article\s*\{[\s\S]*?min-height:/s,
  'Article list rows must be tall enough for all three text lines');
assert.match(template, /magazine-issue__article-list-excerpt[\s\S]*?article\.excerpt/,
  'each public Article list row must display its 20-word excerpt');
assert.match(template, /Author:\s*\{\{ article\.author \}\}/,
  'the public Article list must label its selected Author');
assert.match(template, /Approx\. Reading time:\s*\{\{ article\.readingTime \}\}/,
  'the public Article list must replace its chevron with reading time');
assert.match(template, /magazine-issue__article-meta-rail[\s\S]*?article\.readingTime[\s\S]*?article\.author/s,
  'the public Article reading time and Author must share a dedicated right-hand rail');
assert.match(styles, /\.magazine-issue__article-meta-rail\s*\{[\s\S]*?justify-content:\s*space-between;/s,
  'the metadata rail must align reading time to the top-right and Author to the bottom-right');
assert.match(styles, /\.magazine-issue__article-close:hover[\s\S]*?background:\s*#fff;[\s\S]*?color:\s*#33373D;/s,
  'the Article close control must use the site-wide button hover treatment');

console.log('magazine issue page contracts pass');
