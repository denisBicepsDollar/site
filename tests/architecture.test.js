import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('each application exposes a test command', () => {
  for (const app of ['admin', 'web', 'api']) {
    const pkg = JSON.parse(readFileSync(new URL(`../apps/${app}/package.json`, import.meta.url)));
    assert.ok(pkg.scripts.test, `${app} must have a test script`);
  }
});
