import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('enabled buttons get pointer cursors in the storefront and admin without overriding disabled controls', async () => {
  for (const path of ['../src/app/globals.css', '../../admin/src/index.css']) {
    const css = await readFile(new URL(path, import.meta.url), 'utf8');
    const rule = css.match(/:where\(:is\(button,\s*\[role="button"\][^}]+@apply cursor-pointer;\s*}/);
    assert.ok(rule, `pointer rule is missing from ${path}`);
    assert.match(rule[0], /:not\(:disabled\)/);
    assert.match(rule[0], /:not\(\[data-disabled\]\)/);
    assert.match(rule[0], /:not\(\[aria-disabled="true"\]\)/);
    assert.match(rule[0], /input\[type="submit"\]/);
  }
});
