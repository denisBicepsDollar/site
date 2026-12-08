import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');

test('mobile admin navigation fits small screens and is inert while closed', async () => {
  const sidebar = await source('../src/widgets/sidebar/ui/AsideBar.tsx');
  const header = await source('../src/shared/ui/sections/entity-page-header.tsx');
  assert.match(sidebar, /inert=\{!isMobileOpen\}/);
  assert.match(sidebar, /max-w-\[min\(18rem,100vw\)\]/);
  assert.match(sidebar, /min-h-0 flex-1 flex-col gap-2 overflow-y-auto/);
  assert.match(header, /pt-18.*md:pt-4/);
});

test('table controls, bulk actions and product variants wrap on narrow screens', async () => {
  const toolbar = await source('../src/shared/ui/data-table/table-toolbar.tsx');
  const selected = await source('../src/shared/ui/data-table/selected-rows-bar.tsx');
  const variant = await source('../src/features/products/product/components/variant-row.tsx');
  assert.match(toolbar, /2xl:flex-row/);
  assert.match(toolbar, /grid-cols-1 gap-2 min-\[400px\]:grid-cols-2/);
  assert.match(selected, /max-w-\[calc\(100vw-1\.5rem\)\].*flex-wrap/);
  assert.match(selected, /inert=\{!visible\}/);
  assert.match(variant, /grid-cols-2 min-\[360px\]:grid-cols/);
  assert.match(variant, /flex-wrap items-center justify-center/);
});
