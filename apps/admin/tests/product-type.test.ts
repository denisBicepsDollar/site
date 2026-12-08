import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveProductTypeFields} from '../src/features/products/product/model/product-type';
import {createFormState} from '../src/features/products/product/model/formState';
import {buildSnapshot} from '../src/features/products/product/model/snapshot';

test('normalizes Latin type and subtype codes and Russian labels independently', () => {
  assert.deepEqual(resolveProductTypeFields({type: ' Monstera-2 ', subtypeCode: ' Leaf_2 ', subtype: ' Листовая ', catalogTypeLabel: ' Монстеры '}, null, true), {type: 'monstera-2', subtypeCode: 'leaf_2', subtype: 'Листовая', catalogTypeLabel: 'Монстеры'});
  assert.throws(() => resolveProductTypeFields({type: '', subtypeCode: '', subtype: '', catalogTypeLabel: ''}, null, true), /трёх латинских букв/);
});

test('validates languages and requires a type for a catalog label', () => {
  const fields = {type: 'monstera', subtypeCode: 'leaf', subtype: '', catalogTypeLabel: ''};
  for (const type of ['монстера', '123', 'a b', 'foo/bar']) assert.throws(() => resolveProductTypeFields({...fields, type}, null, true), /Тип/);
  for (const subtypeCode of ['лист', '123', 'a b', 'foo/bar']) assert.throws(() => resolveProductTypeFields({...fields, subtypeCode}, null, true), /подтипа/);
  for (const subtype of ['monstera', 'Монстера test', '123']) assert.throws(() => resolveProductTypeFields({...fields, subtype}, null, true), /Подтип/);
  assert.throws(() => resolveProductTypeFields({...fields, type: '', catalogTypeLabel: 'Монстеры'}, null, true));
  assert.throws(() => resolveProductTypeFields({...fields, type: 'monstera', catalogTypeLabel: 'Monstera'}, null, true));
});

test('edits preserve legacy values, permit clearing, and do not overwrite labels implicitly', () => {
  const original = {type: 'old-type', subtype: 'legacy-latin', subtypeCode: ''};
  assert.deepEqual(resolveProductTypeFields({...original, catalogTypeLabel: ''}, original, false), {});
  assert.deepEqual(resolveProductTypeFields({type: '', subtype: '', subtypeCode: '', catalogTypeLabel: ''}, original, false), {type: '', subtype: ''});
  assert.deepEqual(resolveProductTypeFields({...original, catalogTypeLabel: 'Новый тип'}, original, false), {type: 'old-type', catalogTypeLabel: 'Новый тип'});
  assert.deepEqual(resolveProductTypeFields({...original, subtypeCode: 'LEAF', catalogTypeLabel: ''}, original, false), {subtypeCode: 'leaf'});
  assert.deepEqual(resolveProductTypeFields({...original, subtypeCode: '', catalogTypeLabel: ''}, {...original, subtypeCode: 'leaf'}, false), {subtypeCode: ''});
});

test('both subtype fields and the catalog label participate in unsaved changes', () => {
  const state = createFormState({type: 'monstera', subtype: 'Листовая', subtypeCode: 'leaf'});
  assert.equal(state.subtype, 'Листовая');
  assert.equal(state.subtypeCode, 'leaf');
  assert.notEqual(buildSnapshot(state), buildSnapshot({...state, subtype: 'Фикус'}));
  assert.notEqual(buildSnapshot(state), buildSnapshot({...state, subtypeCode: 'other'}));
  assert.notEqual(buildSnapshot(state), buildSnapshot({...state, catalogTypeLabel: 'Монстеры'}));
});

test('creating requires three Latin letters in each code, while editing remains compatible', () => {
  const base = {type: 'monstera', subtypeCode: 'leaf', subtype: '', catalogTypeLabel: ''};
  for (const code of ['', 'ab', 'a-1-b']) {
    assert.throws(() => resolveProductTypeFields({...base, type: code}, null, true), /трёх латинских букв/);
    assert.throws(() => resolveProductTypeFields({...base, subtypeCode: code}, null, true), /трёх латинских букв/);
  }
  assert.deepEqual(resolveProductTypeFields({...base, type: 'a1-bc', subtypeCode: 'l_2-eaf'}, null, true), {type: 'a1-bc', subtypeCode: 'l_2-eaf', subtype: ''});
  assert.deepEqual(resolveProductTypeFields({...base, type: '', subtypeCode: ''}, {type: '', subtypeCode: ''}, false), {});
});
