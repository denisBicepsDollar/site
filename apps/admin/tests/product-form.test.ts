import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFormState, addVariant, removeVariant, removeVariantPhoto, addVariantPhotos, updateVariantCover} from '../src/features/products/product/model/formState';
import {buildSnapshot} from '../src/features/products/product/model/snapshot';
import {collectPhotos, findCoverIndex, findVariantPhotoIndex, stepIndex} from '../src/features/products/product/model/photos';
import {getUniqueStatuses} from '../src/shared/ui/data-table/tableUtils';

test('product form normalizes placeholders, image order and missing values', () => {
  const state = createFormState({name: 'Ирис', previewImage: '/default-image.png', variants: [{id: '1', stock: '3', previewImage: ' a.jpg ', images: ['b.jpg', 'a.jpg', '/default-image.png']}]});
  assert.equal(state.cover, '');
  assert.equal(state.status, 'draft');
  assert.deepEqual(state.variants[0].images, ['a.jpg', 'b.jpg']);
  assert.equal(state.variants[0].stock, 3);
});

test('variants are added once, inherit base price and preserve immutable state', () => {
  const initial = createFormState({price: '450'});
  const next = addVariant(initial, ' D7 ');
  assert.equal(initial.variants.length, 0);
  assert.equal(next.variants[0].price, 450);
  assert.equal(next.variants[0].name, 'D7');
  assert.equal(addVariant(next, 'D7'), next);
  assert.equal(addVariant(next, '').variants.length, 2);
});

test('photo operations keep a valid variant preview and product cover', () => {
  let state = addVariant(createFormState({}), 'D7');
  state = addVariantPhotos(state, 0, ['a.jpg', 'b.jpg']);
  assert.equal(state.cover, 'a.jpg');
  state = updateVariantCover(state, 0, {previewImage: 'b.jpg'});
  assert.deepEqual(state.variants[0].images, ['b.jpg', 'a.jpg']);
  state = removeVariantPhoto(state, 0, 1);
  assert.equal(state.cover, 'b.jpg');
  assert.equal(state.variants[0].previewImage, 'b.jpg');
  assert.equal(removeVariant(state, 0).cover, '');
});

test('removing one variant retains a cover shared by another variant', () => {
  const state = createFormState({previewImage: 'a.jpg', variants: [{images: ['a.jpg']}, {images: ['a.jpg', 'b.jpg']}]});
  assert.equal(removeVariant(state, 0).cover, 'a.jpg');
});

test('snapshots treat string and numeric prices as the same but detect changes', () => {
  const state = createFormState({price: '450', variants: [{name: 'D7', stock: '2', price: '500'}]});
  const equivalent = {...state, basePrice: 450, variants: [{...state.variants[0], price: 500}]};
  assert.equal(buildSnapshot(state), buildSnapshot(equivalent));
  assert.notEqual(buildSnapshot(state), buildSnapshot({...equivalent, name: 'changed'}));
});

test('photo viewer avoids duplicate cover and wraps navigation', () => {
  const variants = [{name: 'D7', images: ['a.jpg', 'b.jpg']}];
  const photos = collectPhotos('a.jpg', variants);
  assert.equal(photos.length, 2);
  assert.equal(findCoverIndex(photos, 'a.jpg'), 0);
  assert.equal(findVariantPhotoIndex(photos, 0, 1), 1);
  assert.equal(stepIndex(0, -1, photos.length), 1);
  assert.equal(collectPhotos('cover.jpg', variants)[0].variantIndex, null);
});

test('table status tabs count all rows while excluding empty status tabs', () => {
  assert.deepEqual(getUniqueStatuses([{status: 'active'}, {status: 'draft'}, {status: 'active'}, {}, {status: null}]), [
    {label: 'all', count: 5}, {label: 'active', count: 2}, {label: 'draft', count: 1},
  ]);
});
