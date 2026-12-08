import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveProductTypeFields} from '../src/features/products/product/model/product-type';
import {createFormState} from '../src/features/products/product/model/formState';
import {buildSnapshot} from '../src/features/products/product/model/snapshot';

test('new type, Russian subtype and separate catalog label are normalized independently', () => {
  assert.deepEqual(resolveProductTypeFields({type: ' Monstera-2 ', subtype: ' Монстера ', catalogTypeLabel: ' Монстеры '}, null, true), {type: 'monstera-2', subtype: 'Монстера', catalogTypeLabel: 'Монстеры'});
  assert.deepEqual(resolveProductTypeFields({type: '', subtype: '', catalogTypeLabel: ''}, null, true), {type: '', subtype: ''});
});

test('validates language and requires a type for a catalog label', () => {
  const fields = {type: '', subtype: '', catalogTypeLabel: ''};
  for (const type of ['монстера', '123', 'a b', 'foo/bar']) assert.throws(() => resolveProductTypeFields({...fields, type}, null, true), /Тип/);
  for (const subtype of ['monstera', 'Монстера test', '123']) assert.throws(() => resolveProductTypeFields({...fields, subtype}, null, true), /Подтип/);
  assert.throws(() => resolveProductTypeFields({...fields, catalogTypeLabel: 'Монстеры'}, null, true));
  assert.throws(() => resolveProductTypeFields({...fields, type: 'monstera', catalogTypeLabel: 'Monstera'}, null, true));
});

test('edits preserve legacy values, permit clearing, and do not overwrite labels implicitly', () => {
  const original = {type: 'old-type', subtype: 'legacy-latin'};
  assert.deepEqual(resolveProductTypeFields({...original, catalogTypeLabel: ''}, original, false), {});
  assert.deepEqual(resolveProductTypeFields({type: '', subtype: '', catalogTypeLabel: ''}, original, false), {type: '', subtype: ''});
  assert.deepEqual(resolveProductTypeFields({...original, catalogTypeLabel: 'Новый тип'}, original, false), {type: 'old-type', catalogTypeLabel: 'Новый тип'});
});

test('subtype and new catalog label participate in unsaved changes snapshot', () => {
  const state = createFormState({type: 'monstera', subtype: 'Монстера'});
  assert.equal(state.subtype, 'Монстера');
  assert.notEqual(buildSnapshot(state), buildSnapshot({...state, subtype: 'Фикус'}));
  assert.notEqual(buildSnapshot(state), buildSnapshot({...state, catalogTypeLabel: 'Монстеры'}));
});
