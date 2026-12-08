import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {getProductBreadcrumbs, getRelatedProducts, getTypeCatalogHref} from '../src/pages-flat/product/lib/product-navigation';

const product = {id: 'one', name: 'Монстера', category: 'indoor', subcategory: 'foliage', type: 'Monstera', price: 100, stock: 1};
const labels = {categories: {indoor: 'Комнатные'}, subcategories: {foliage: 'Декоративно-лиственные'}, types: {monstera: 'Монстеры'}};

test('product breadcrumbs include the Russian type label and a type-filtered catalog link', () => {
  assert.deepEqual(getProductBreadcrumbs(product, labels), [
    {label: 'Главная', href: '/'},
    {label: 'Каталог', href: '/products'},
    {label: 'Комнатные', href: '/products/indoor'},
    {label: 'Декоративно-лиственные', href: '/products/indoor/foliage'},
    {label: 'Монстеры', href: '/products?type=Monstera'},
    {label: 'Монстера'},
  ]);
  assert.equal(getTypeCatalogHref(' код & сорт '), '/products?type=%D0%BA%D0%BE%D0%B4%20%26%20%D1%81%D0%BE%D1%80%D1%82');
});

test('breadcrumbs support missing category or subcategory, absent labels and legacy duplicate codes', () => {
  assert.deepEqual(getProductBreadcrumbs({...product, category: null, subcategory: null}, {}), [
    {label: 'Главная', href: '/'}, {label: 'Каталог', href: '/products'},
    {label: 'Monstera', href: '/products?type=Monstera'}, {label: 'Монстера'},
  ]);
  assert.equal(getProductBreadcrumbs({...product, subcategory: ' MONSTERA '}, labels).filter(c => c.label === 'Монстеры').length, 1);
  assert.equal(getProductBreadcrumbs({...product, type: null}, labels).some(c => c.href?.includes('?type=')), false);
});

test('related products use only the same non-empty type irrespective of category, excluding the product and limiting the count', () => {
  const candidates = [
    {id: 'one', type: 'monstera', category: 'indoor'},
    {id: 'two', type: ' MONSTERA ', category: 'outdoor'},
    {id: 'three', type: 'ficus', category: 'indoor'},
    {id: 'four', type: null, category: 'indoor'},
    ...Array.from({length: 8}, (_, i) => ({id: `other${i}`, type: 'monstera', category: 'indoor'})),
  ];
  const related = getRelatedProducts(product, candidates);
  assert.equal(related.length, 6);
  assert.equal(related[0].id, 'two');
  assert.ok(related.every(item => item.id !== product.id && item.type?.trim().toLowerCase() === 'monstera'));
  assert.deepEqual(getRelatedProducts({...product, type: null}, candidates), []);
  assert.deepEqual(getRelatedProducts({...product, type: '  '}, candidates), []);
});

test('product loader requests related products by type and uses the same breadcrumbs for structured data', async () => {
  const source = await readFile(new URL('../src/app/product/[slug]/page.tsx', import.meta.url), 'utf8');
  assert.match(source, /getCachedCatalogProducts\(\{ type: product\.type\.trim\(\), page: "1" \}\)/);
  assert.match(source, /getProductBreadcrumbs\(product, labels\)/);
  assert.match(source, /Promise\.resolve\(\{ data: \[\], meta: undefined \}\)/);
});
