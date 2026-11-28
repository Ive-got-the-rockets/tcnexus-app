const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const environment = fs.readFileSync(path.join(root, 'src/environments/environment.ts'), 'utf8');
const angular = fs.readFileSync(path.join(root, 'angular.json'), 'utf8');
const proxyPath = path.join(root, 'proxy.conf.json');
const packageJson = fs.readFileSync(path.join(root, 'package.json'), 'utf8');
assert.ok(fs.existsSync(proxyPath), 'local proxy configuration is present');
const proxy = fs.existsSync(proxyPath) ? fs.readFileSync(proxyPath, 'utf8') : '';

assert.match(environment, /apiBaseUrl:\s*'\/api'/);
assert.match(angular, /"proxyConfig":\s*"proxy\.conf\.json"/);
assert.match(proxy, /"\/api"/);
assert.match(proxy, /"http:\/\/localhost:8082"/);
assert.match(proxy, /"\^\/api"/);
assert.match(proxy, /"\/wp-json\/tcnexus\/v1"/);
assert.match(packageJson, /"start":\s*"ng serve --host 127\.0\.0\.1 --port 4201"/);

console.log('local frontend API requests use the same-origin proxy');
