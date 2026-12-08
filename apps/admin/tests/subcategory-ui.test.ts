import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React, {act, useState} from 'react';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url: 'http://localhost/', pretendToBeVisual: true});
Object.assign(globalThis, {React, window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, getComputedStyle: dom.window.getComputedStyle, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), Node: dom.window.Node, IS_REACT_ACT_ENVIRONMENT: true});
const {createRoot} = await import('react-dom/client');
const {SubcategorySelect} = await import('../src/features/products/product/ui/subcategory-select');
const root = createRoot(document.getElementById('root')!);
after(async () => {await act(() => root.unmount()); dom.window.close();});

function ControlledField({category = 'indoor'}: {category?: string}) {
  const [value, setValue] = useState('');
  return React.createElement(React.Fragment, null,
    React.createElement(SubcategorySelect, {category, value, onChange: setValue, options: {rose: 'Розы'}}),
    React.createElement('output', null, value));
}

async function changeInput(value: string) {
  const input = document.querySelector<HTMLInputElement>('#product-subcategory')!;
  await act(() => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  });
}

async function choose(label: string, itemText: string) {
  const trigger = document.querySelector<HTMLButtonElement>(`button[aria-label="Выбрать ${label}"]`)!;
  assert.ok(trigger);
  await act(() => {trigger.click();});
  const items = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  const item = items.find(el => el.textContent?.includes(itemText));
  assert.ok(item, `option ${itemText} is visible`);
  await act(() => {item.click();});
}

test('indoor dropdown shows Russian choices and stores the exact correct slugs', async () => {
  await act(() => root.render(React.createElement(ControlledField, {key: 'indoor'})));
  const input = document.querySelector<HTMLInputElement>('#product-subcategory')!;
  await choose('подкатегорию', 'Декоративно-лиственные');
  assert.equal(document.querySelector('output')!.textContent, 'foliage');
  assert.equal(input.value, 'Декоративно-лиственные');
  await choose('подкатегорию', 'Цветущие');
  assert.equal(document.querySelector('output')!.textContent, 'flowering');
  await changeInput('tropical');
  assert.equal(document.querySelector('output')!.textContent, 'tropical');
  await choose('подкатегорию', 'Не выбрано');
  assert.equal(document.querySelector('output')!.textContent, '');
});

test('garden dropdown allows blank, custom values, and translated choices', async () => {
  await act(() => root.render(React.createElement(ControlledField, {category: 'outdoor', key: 'outdoor'})));
  assert.equal(document.querySelector<HTMLInputElement>('#product-subcategory')!.value, '');
  await choose('подкатегорию', 'Розы');
  assert.equal(document.querySelector('output')!.textContent, 'rose');
  await changeInput('Пионы');
  assert.equal(document.querySelector('output')!.textContent, 'Пионы');
  await choose('подкатегорию', 'Не выбрано');
  assert.equal(document.querySelector('output')!.textContent, '');
});

test('existing and asynchronously hydrated values, including legacy typo, are preserved', async () => {
  await act(() => root.render(React.createElement(SubcategorySelect, {category: 'indoor', value: '', onChange: () => {}})));
  await act(() => root.render(React.createElement(SubcategorySelect, {category: 'indoor', value: 'Ароидные', onChange: () => {}})));
  assert.equal(document.querySelector<HTMLInputElement>('#product-subcategory')!.value, 'Ароидные');
  await act(() => root.render(React.createElement(SubcategorySelect, {category: 'indoor', value: 'foliage', onChange: () => {}})));
  assert.equal(document.querySelector<HTMLInputElement>('#product-subcategory')!.value, 'Декоративно-лиственные');
  await act(() => root.render(React.createElement(SubcategorySelect, {category: 'indoor', value: 'fooliage', onChange: () => {}})));
  assert.match(document.querySelector<HTMLInputElement>('#product-subcategory')!.value, /старый код: fooliage/);
});

test('category menu shows only the two labels and returns catalog slugs', async () => {
  const {CategorySelect} = await import('../src/features/products/product/ui/category-select');
  let selected = '';
  await act(() => root.render(React.createElement(CategorySelect, {
    value: 'indoor', options: ['indoor', 'outdoor'], onChange: (value: string) => {selected = value;},
  })));
  const trigger = document.querySelector('button')!;
  assert.match(trigger.textContent!, /Комнатные/);
  await act(() => {trigger.click();});
  const items = Array.from(document.querySelectorAll('[role="menuitemradio"]')) as HTMLElement[];
  assert.deepEqual(items.map(item => item.textContent?.trim()), ['Комнатные', 'Садовые']);
  await act(() => {items[1].click();});
  assert.equal(selected, 'outdoor');
});


test('product type UI displays independent type, subtype and catalog label inputs', async () => {
  const {ProductTypeFields} = await import('../src/features/products/product/components/product-type-fields');
  await act(() => root.render(React.createElement(ProductTypeFields, {
    type: 'monstera', subtype: 'Листовая', subtypeCode: 'leaf', catalogTypeLabel: '', currentTypeLabel: 'Монстеры',
    onTypeChange: () => {}, onSubtypeChange: () => {}, onSubtypeCodeChange: () => {}, onCatalogTypeLabelChange: () => {},
  })));
  assert.equal(document.querySelector<HTMLInputElement>('#product-type')!.value, 'monstera');
  assert.equal(document.querySelector<HTMLInputElement>('#product-subtype')!.value, 'Листовая');
  const subtypeCode = document.querySelector<HTMLInputElement>('#product-subtype-code')!;
  assert.equal(subtypeCode.value, 'leaf');
  assert.equal(subtypeCode.getAttribute('list'), null);
  assert.equal(subtypeCode.parentElement?.querySelector('button'), null);
  assert.equal(document.querySelector<HTMLInputElement>('#product-type-label')!.value, '');
  assert.equal(document.querySelector<HTMLInputElement>('#product-type-label')!.placeholder, 'Монстеры');
  assert.match(document.body.textContent!, /для всех товаров/);
});


test('Latin type has a dropdown with existing catalog options and accepts custom codes', async () => {
  const {ProductTypeFields} = await import('../src/features/products/product/components/product-type-fields');
  function ControlledType() {
    const [type, setType] = useState('');
    return React.createElement(React.Fragment, null,
      React.createElement(ProductTypeFields, {type, typeOptions: {monstera: 'Монстеры', rose: 'Розы'}, subtype: '', subtypeCode: '', catalogTypeLabel: '', currentTypeLabel: '', onTypeChange: setType, onSubtypeChange: () => {}, onSubtypeCodeChange: () => {}, onCatalogTypeLabelChange: () => {}}),
      React.createElement('output', null, type));
  }
  await act(() => root.render(React.createElement(ControlledType)));
  await choose('тип', 'monstera — Монстеры');
  assert.equal(document.querySelector('output')!.textContent, 'monstera');
  const input = document.querySelector<HTMLInputElement>('#product-type')!;
  assert.equal(input.value, 'monstera');
  await act(() => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(input, 'custom-type');
    input.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  });
  assert.equal(document.querySelector('output')!.textContent, 'custom-type');
  await choose('тип', 'Не выбрано');
  assert.equal(document.querySelector('output')!.textContent, '');
});

test('subtype has separate free-text Latin and Russian inputs without dropdowns', async () => {
  const {ProductTypeFields} = await import('../src/features/products/product/components/product-type-fields');
  function ControlledSubtype() {
    const [subtypeCode, setSubtypeCode] = useState('');
    const [subtype, setSubtype] = useState('');
    return React.createElement(React.Fragment, null,
      React.createElement(ProductTypeFields, {type: '', subtype, subtypeCode, catalogTypeLabel: '', currentTypeLabel: '', onTypeChange: () => {}, onSubtypeChange: setSubtype, onSubtypeCodeChange: setSubtypeCode, onCatalogTypeLabelChange: () => {}}),
      React.createElement('output', null, `${subtypeCode}|${subtype}`));
  }
  await act(() => root.render(React.createElement(ControlledSubtype)));
  for (const [id, value] of [['product-subtype-code', 'leaf-2'], ['product-subtype', 'Листовая']]) {
    const input = document.getElementById(id) as HTMLInputElement;
    assert.equal(input.parentElement?.querySelector('button'), null);
    await act(() => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
    });
  }
  assert.equal(document.querySelector('output')!.textContent, 'leaf-2|Листовая');
});
