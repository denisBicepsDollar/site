import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React, {act} from 'react';

// NEXT_PUBLIC_DADATA_TOKEN is absent in this test: a customer can still type an address.
test('renders a manual address field when no public DaData token is configured', async () => {
  delete process.env.NEXT_PUBLIC_DADATA_TOKEN;
  const dom = new JSDOM('<!doctype html><div id="root"></div>', {url: 'http://localhost', pretendToBeVisual: true});
  Object.assign(globalThis, {React, self: dom.window, window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, HTMLInputElement: dom.window.HTMLInputElement, HTMLFormElement: dom.window.HTMLFormElement, Element: dom.window.Element, Node: dom.window.Node, getComputedStyle: dom.window.getComputedStyle, IS_REACT_ACT_ENVIRONMENT: true});
  require.extensions['.css'] = () => {};
  const {createRoot} = await import('react-dom/client');
  const {DeliveryAddress} = await import('../src/features/checkout/ui/delivery-address');
  const {useOrderStore} = await import('../src/entities/order');
  const root = createRoot(document.getElementById('root')!);
  try {
    await act(() => root.render(React.createElement(DeliveryAddress)));
    const input = document.querySelector<HTMLInputElement>('#address');
    assert.ok(input);
    assert.equal(input.required, true);
    await act(() => useOrderStore.getState().handleAddressChange('fullAddress', 'г Москва, ул Тверская, д 1'));
    assert.equal(input.value, 'г Москва, ул Тверская, д 1');
    const postal = document.querySelector<HTMLInputElement>('#delivery-postal-code');
    assert.ok(postal);
    await act(() => useOrderStore.getState().handleAddressChange('postalCode', '123456'));
    assert.equal(postal.value, '123456');
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});
