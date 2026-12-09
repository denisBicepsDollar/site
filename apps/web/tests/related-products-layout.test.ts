import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('related products wrap into responsive rows without a nested scrolling region', async () => {
  const source = await readFile(new URL('../src/pages-flat/product/ui/product-screen.tsx', import.meta.url), 'utf8');
  const section = source.slice(source.indexOf('{related.length > 0 && ('));
  assert.match(section, /grid grid-cols-2 gap-3 sm:grid-cols-\[repeat\(auto-fill,min\(220px,100%\)\)\]/);
  assert.match(section, /related\.map\(\(p, i\)/);
  assert.match(section, /<ProductCard product=\{p\} compactOnMobile\s*\/>/);
  assert.doesNotMatch(section, /overflow-[xy]-(auto|scroll)|overscroll-|snap-|tabIndex=\{0\}/);
});
