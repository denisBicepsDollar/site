import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CATEGORIES, INDOOR_SUBCATEGORIES, getCategoryLabel, getSizePresets} from '../src/features/products/product/constants';
import {changeProductCategory, resolveSubcategory} from '../src/features/products/product/model/category';
import {createFormState} from '../src/features/products/product/model/formState';

test('new product category choices use storefront slugs and Russian labels', () => {
  assert.deepEqual(CATEGORIES, ['indoor', 'outdoor']);
  assert.deepEqual(CATEGORIES.map(getCategoryLabel), ['Комнатные', 'Садовые']);
  assert.equal(createFormState({isCreate: true}).category, 'indoor');
  assert.deepEqual(getSizePresets('indoor'), ['D5', 'D7', 'D10']);
  assert.deepEqual(getSizePresets('outdoor'), ['P9', 'C1', 'C2']);
  assert.deepEqual(getSizePresets('Комнатные'), getSizePresets('indoor'));
});

test('indoor subcategory is required and accepts presets or custom Latin slugs', () => {
  assert.deepEqual(INDOOR_SUBCATEGORIES, ['fooliage', 'flowering']);
  for (const value of INDOOR_SUBCATEGORIES) assert.equal(resolveSubcategory('indoor', value, true), value);
  assert.equal(resolveSubcategory('indoor', ' Tropical_Plants-2 ', true), 'tropical_plants-2');
  for (const value of ['', 'цветы', 'some space', '---', '123', 'a/b']) {
    assert.throws(() => resolveSubcategory('indoor', value, true));
  }
  assert.throws(() => resolveSubcategory('arbitrary', 'test', true));
});

test('changing category resets the previous subcategory without mutating state', () => {
  const previous = {category: 'indoor', subcategory: 'flowering', name: 'Ирис'};
  assert.equal(changeProductCategory(previous, 'indoor'), previous);
  assert.deepEqual(changeProductCategory(previous, 'outdoor'), {category: 'outdoor', subcategory: '', name: 'Ирис'});
  assert.equal(previous.subcategory, 'flowering');
});

test('garden creation and editing of historical products keep their existing behavior', () => {
  assert.equal(resolveSubcategory('outdoor', '', true), 'outdoor');
  assert.equal(resolveSubcategory('outdoor', 'Пион', true), 'Пион');
  assert.equal(resolveSubcategory('Комнатные', 'Ароидные', false), 'Ароидные');
  assert.equal(resolveSubcategory('indoor', '', false), 'indoor');
});
