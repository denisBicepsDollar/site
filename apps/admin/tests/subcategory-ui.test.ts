import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React, {act, useState} from 'react';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url: 'http://localhost/', pretendToBeVisual: true});
Object.assign(globalThis, {React, window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, getComputedStyle: dom.window.getComputedStyle, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), Node: dom.window.Node, IS_REACT_ACT_ENVIRONMENT: true});
const {createRoot} = await import('react-dom/client');
const {IndoorSubcategorySelect} = await import('../src/features/products/product/ui/subcategory-select');
const root = createRoot(document.getElementById('root')!);
after(async () => {await act(() => root.unmount()); dom.window.close();});

function ControlledField() {
  const [value, setValue] = useState('');
  return React.createElement(IndoorSubcategorySelect, {value, onChange: setValue});
}

test('indoor subcategory UI selects presets and supports custom input', async () => {
  await act(() => root.render(React.createElement(ControlledField)));
  const select = document.querySelector('select')!;
  assert.deepEqual(Array.from(select.options).map(option => option.value), ['', 'fooliage', 'flowering', 'custom']);
  await act(() => {select.value = 'flowering'; select.dispatchEvent(new dom.window.Event('change', {bubbles: true}));});
  assert.equal(select.value, 'flowering');
  assert.equal(document.querySelector('#product-custom-subcategory'), null);
  await act(() => {select.value = 'custom'; select.dispatchEvent(new dom.window.Event('change', {bubbles: true}));});
  assert.equal(select.value, 'custom');
  const input = document.querySelector<HTMLInputElement>('#product-custom-subcategory');
  assert.ok(input);
  await act(() => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, 'tropical');
    input.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  });
  assert.equal(input.value, 'tropical');
  assert.match(document.querySelector('#subcategory-hint')!.textContent!, /Латиница/);
  await act(() => {select.value = 'fooliage'; select.dispatchEvent(new dom.window.Event('change', {bubbles: true}));});
  assert.equal(select.value, 'fooliage');
  assert.equal(document.querySelector('#product-custom-subcategory'), null);
});

test('editing a hydrated legacy subcategory shows the original value', async () => {
  await act(() => root.render(React.createElement(IndoorSubcategorySelect, {value: '', onChange: () => {}})));
  await act(() => root.render(React.createElement(IndoorSubcategorySelect, {value: 'Ароидные', onChange: () => {}})));
  assert.equal(document.querySelector('select')!.value, 'custom');
  assert.equal(document.querySelector<HTMLInputElement>('#product-custom-subcategory')!.value, 'Ароидные');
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
    type: 'monstera', subtype: 'Монстера', catalogTypeLabel: '', currentTypeLabel: 'Монстеры',
    onTypeChange: () => {}, onSubtypeChange: () => {}, onCatalogTypeLabelChange: () => {},
  })));
  assert.equal(document.querySelector<HTMLInputElement>('#product-type')!.value, 'monstera');
  assert.equal(document.querySelector<HTMLInputElement>('#product-subtype')!.value, 'Монстера');
  assert.equal(document.querySelector<HTMLInputElement>('#product-type-label')!.value, '');
  assert.equal(document.querySelector<HTMLInputElement>('#product-type-label')!.placeholder, 'Монстеры');
  assert.match(document.body.textContent!, /для всех товаров/);
});
