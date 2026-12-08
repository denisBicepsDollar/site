import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');

test('catalog uses two responsive columns on phones and 220px tracks on larger screens', async () => {
  const list = await source('../src/widgets/catalog-grid/ui/product-list.tsx');
  assert.match(list, /grid-cols-2 gap-3 sm:grid-cols-\[repeat\(auto-fill,min\(220px,100%\)\)\]/);
  assert.match(list, /<ProductCard\s+key=\{product.id\}\s+product=\{product\}\s+compactOnMobile/);
});

test('catalog cards are compact on phones without changing other product cards', async () => {
  const {ProductCard} = await import('../src/entities/product/ui/product-card');
  const product = {id: '1', name: 'Монстера', price: 100, oldPrice: 150, stock: 2};
  const compact = renderToStaticMarkup(React.createElement(ProductCard, {product, compactOnMobile: true}));
  const regular = renderToStaticMarkup(React.createElement(ProductCard, {product}));
  assert.match(compact, /aspect-square sm:aspect-\[4\/5\]/);
  assert.match(compact, /p-2\.5 sm:p-4/);
  assert.match(compact, /Монстера/);
  assert.match(compact, /Осталось 2 единиц/);
  assert.match(regular, /aspect-\[4\/5\]/);
  assert.doesNotMatch(regular, /aspect-square sm:aspect/);
});

test('header scrolls with the page below lg and desktop has only one top offset', async () => {
  const header = await source('../src/widgets/header/ui/header.tsx');
  const layout = await source('../src/app/layout.tsx');
  assert.match(header, /relative z-40 lg:fixed lg:inset-x-0 lg:top-0/);
  assert.match(header, /aria-label="Корзина"/);
  assert.match(layout, /bg-cream lg:pt-28/);
  assert.match(layout, /pt-6 pb-16 md:pb-24 lg:pt-0/);
});
