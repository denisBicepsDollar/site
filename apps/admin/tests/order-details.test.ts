import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React, {act} from 'react';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url: 'http://localhost/dashboard/orders/1'});
Object.assign(globalThis, {React, window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node, IS_REACT_ACT_ENVIRONMENT: true});
const {createRoot} = await import('react-dom/client');
const {CustomerPaymentCard} = await import('../src/features/orders/detail/components/customer-card');
const {OrderItemsCard} = await import('../src/features/orders/detail/components/order-items-card');
const root = createRoot(document.getElementById('root')!);
after(async () => {await act(() => root.unmount()); dom.window.close();});

test('customer and payment details remain visible without an avatar or truncated text', async () => {
  const customer = {name: 'Очень длинное имя покупателя', initials: 'ОД', phone: '+7 999 123-45-67', email: 'very-long-address@example.com'};
  const payment = {method: 'Оплата после подтверждения заказа', status: 'Ожидает оплаты'};
  await act(() => root.render(React.createElement(CustomerPaymentCard, {customer, payment})));
  for (const value of [customer.name, customer.phone, customer.email, payment.method]) {
    const el = Array.from(document.querySelectorAll('p')).find(p => p.textContent === value)!;
    assert.ok(el);
    assert.doesNotMatch(el.className, /\btruncate\b/);
  }
  assert.doesNotMatch(document.body.textContent!, /ОД/);
  assert.equal(document.querySelector('[data-slot="avatar"]'), null);
});

test('order item uses its image and safely falls back if missing or broken', async () => {
  const items = [
    {id: 1, name: 'Монстера', previewImage: '/uploads/a.jpg', options: 'D12', quantity: 1, price: 500},
    {id: 2, name: 'Роза', previewImage: null, options: '', quantity: 2, price: 400},
  ];
  await act(() => root.render(React.createElement(OrderItemsCard, {items, itemsTotal: 1300, deliveryPrice: 0, orderTotal: 1300})));
  const image = document.querySelector<HTMLImageElement>('img[alt="Монстера"]')!;
  assert.equal(image.getAttribute('src'), '/uploads/a.jpg');
  assert.equal(document.querySelectorAll('[aria-label="Нет фотографии"]').length, 1);
  await act(() => {image.dispatchEvent(new dom.window.Event('error'));});
  assert.equal(document.querySelector('img[alt="Монстера"]'), null);
  assert.equal(document.querySelectorAll('[aria-label="Нет фотографии"]').length, 2);
});
