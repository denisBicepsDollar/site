import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCatalogFilters, isUnknownEmptyCatalogRoute} from '../src/entities/product/model/catalog-route';
import {decodeRouteSegment, getCategoryLabel, getCategoryPageTitle, getLabelSortOrder, getTypeLabel} from '../src/entities/product/lib/catalog-labels';
import {minorUnitsToMajor} from '../src/shared/lib/money';

test('catalog filters whitelist, trim, decode route and omit default sort', () => {
  assert.deepEqual(normalizeCatalogFilters({q: ['old', '  iris '], sort: 'score', minPrice: ' 100 ', page: '3', size: ' '}, {category: '%D0%A1%D0%B0%D0%B4'}), {q: 'iris', minPrice: '100', category: 'Сад'});
  assert.equal(decodeRouteSegment('%broken'), '%broken');
});

test('empty catalog route differentiates missing categories from filtered empty results', () => {
  const data = {data: [], meta: {counts: {categories: {Garden: 0}, byCategory: {Garden: {Iris: 0}}, typesByCategory: {Garden: {Iris: {Tall: 0}}}}, labels: {categories: {Indoor: 'Комнатные'}}}} as any;
  assert.equal(isUnknownEmptyCatalogRoute(data, {category: 'garden', subcategory: 'IRIS', type: 'tall'}), false);
  assert.equal(isUnknownEmptyCatalogRoute(data, {category: 'garden', subcategory: 'iris', type: 'missing'}), true);
  assert.equal(isUnknownEmptyCatalogRoute(data, {category: 'indoor'}), false);
  assert.equal(isUnknownEmptyCatalogRoute(data, {category: 'missing'}), true);
  assert.equal(isUnknownEmptyCatalogRoute(data, {category: 'missing', q: 'test'}), false);
  assert.equal(isUnknownEmptyCatalogRoute({isError: true, data: []} as any, {category: 'missing'}), false);
});

test('catalog labels are case insensitive and use fallback dictionaries', () => {
  const labels = {categories: {Garden: 'Сад'}, pageTitles: {garden: 'Садовые растения'}, subcategories: {Iris: 'Ирисы'}, order: {category: {Garden: 0}}} as any;
  assert.equal(getCategoryLabel(' garden ', labels), 'Сад');
  assert.equal(getCategoryPageTitle('GARDEN', labels), 'Садовые растения');
  assert.equal(getTypeLabel('iris', labels), 'Ирисы');
  assert.equal(getCategoryLabel('unknown', labels), 'unknown');
  assert.equal(getLabelSortOrder('category', 'garden', labels), 0);
});

test('money conversion respects currency decimal precision', () => {
  assert.equal(minorUnitsToMajor({amount: 12345, currency: 'RUB'}), 123.45);
  assert.equal(minorUnitsToMajor({amount: 12345, currency: 'JPY'}), 12345);
  assert.equal(minorUnitsToMajor({amount: 12345, currency: 'KWD'}), 12.345);
});

test('indoor foliage and flowering have Russian labels without a database dictionary', async () => {
  const {getSubcategoryLabel} = await import('../src/entities/product/lib/catalog-labels');
  assert.equal(getSubcategoryLabel('foliage'), 'Декоративно-лиственные');
  assert.equal(getSubcategoryLabel('flowering'), 'Цветущие');
  assert.equal(getSubcategoryLabel('fooliage'), 'Декоративно-лиственные');
  assert.equal(getSubcategoryLabel('foliage', {subcategories: {foliage: 'Лиственные'}} as any), 'Лиственные');
});
