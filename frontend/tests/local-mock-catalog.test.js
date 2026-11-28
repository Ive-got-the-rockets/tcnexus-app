import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverPath = path.join(frontendRoot, 'mock-api', 'server.js');

test('normal local Angular environment reads the same-origin API proxy', async () => {
  const environment = await readFile(path.join(frontendRoot, 'src', 'environments', 'environment.ts'), 'utf8');
  assert.match(environment, /apiBaseUrl:\s*['"]\/api['"]/);
});

async function waitForServer(url, child) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The mock server needs a moment to bind its port.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  child.kill();
  throw new Error('Mock API did not become ready in time.');
}

test('local mock catalog retains 30 local-demo records and both catalog endpoints', async () => {
  const source = await readFile(serverPath, 'utf8');
  const localDemoRecords = source.match(/local_demo:\s*true/g) ?? [];

  assert.equal(localDemoRecords.length, 30);
  assert.match(source, /req\.url === '\/wp-json\/tcnexus\/v1\/courses'/);
  assert.match(source, /req\.url === '\/wp-json\/tcnexus\/v1\/shows'/);
  assert.match(source, /thumbnail:\s*'\/mock-content\//);
  assert.match(source, /image:\s*'\/mock-content\//);
});
