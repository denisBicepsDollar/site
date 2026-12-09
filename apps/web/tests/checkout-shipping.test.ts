import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React, {act} from 'react';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url: 'http://localhost/checkout', pretendToBeVisual: true});
Object.assign(globalThis, {React, self: dom.window, window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, HTMLInputElement: dom.window.HTMLInputElement, HTMLFormElement: dom.window.HTMLFormElement, Element: dom.window.Element, Node: dom.window.Node, getComputedStyle: dom.window.getComputedStyle, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true});
let ShippingMethods: typeof import('../src/features/checkout/ui/shipping-methods').ShippingMethods;
let store: typeof import('../src/entities/order').useOrderStore;
let root: import('react-dom/client').Root;
let oldCalculate: ReturnType<typeof store.getState>['calculateDelivery'];
const requests: string[] = [];

before(async () => {
  require.extensions['.css'] = () => {};
  ({ShippingMethods} = await import('../src/features/checkout/ui/shipping-methods'));
  ({useOrderStore: store} = await import('../src/entities/order'));
  const {createRoot} = await import('react-dom/client');
  root = createRoot(document.getElementById('root')!);
  oldCalculate = store.getState().calculateDelivery;
  store.setState({calculateDelivery: async (options) => {requests.push(options?.onlyType ?? '');}});
});
after(async () => { if(root) await act(() => root.unmount()); store?.setState({calculateDelivery: oldCalculate}); dom.window.close(); });

test('post tariffs appear only beneath the selected delivery type and remain selectable', async () => {
  const state = store.getState();
  store.setState({
    selectedShippingPath: ['delivery', 'russian_post'],
    shippingAddress: {...state.shippingAddress, postalCode: '123592'},
    deliveryCalculation: {status: 'ready', requestedFor: '123592', message: null, tariffs: [
      {object: '4030', label: 'Обычная посылка', price: 426},
      {object: '47030', label: '1 класс', price: 512},
      {object: '7030', label: 'EMS', price: 800},
    ]},
  });
  await act(() => root.render(React.createElement(ShippingMethods)));
  assert.equal(document.body.textContent!.includes('Доставка в отделение Почты России'), false);
  assert.deepEqual(requests, []);
  await act(() => {document.getElementById('pickup_post_office')!.click();});
  const office = document.getElementById('pickup_post_office')!.closest('label')!.parentElement!;
  assert.match(office.textContent!, /Доставка в отделение Почты России/);
  assert.match(office.textContent!, /Обычная посылка/);
  assert.match(office.textContent!, /1 класс/);
  assert.deepEqual(requests, ['pickup_post_office']);
  await act(() => {document.getElementById('pochta-tariff-47030')!.click();});
  assert.equal(store.getState().deliveryMeta.tariffId, '47030');
  await act(() => {document.getElementById('courier')!.click();});
  const courier = document.getElementById('courier')!.closest('label')!.parentElement!;
  assert.match(courier.textContent!, /Курьер Почты России \(EMS\)/);
  assert.match(courier.textContent!, /EMS/);
  assert.doesNotMatch(document.body.textContent!, /Обычная посылка|Доставка в отделение Почты России/);
  assert.equal(store.getState().deliveryMeta.tariffId, '7030');
  assert.deepEqual(requests, ['pickup_post_office', 'courier']);
  await act(() => {document.getElementById('pickup')!.click();});
  assert.doesNotMatch(document.body.textContent!, /Курьер Почты России \(EMS\)|Обычная посылка/);
});

test('checkout requires two independent unchecked consents and links the documents', async () => {
  const {ReviewOrder} = await import('../src/features/checkout/ui/review-order');
  const {useCartStore} = await import('../src/entities/cart');
  const previousCart = useCartStore.getState().cartItems;
  const previousState = store.getState();
  await act(() => useCartStore.setState({cartItems: [{id: '1', variantId: '1', productId: '1', productName: 'Растение', name: 'Растение', slug: 'plant', price: 100, oldPrice: null, stock: 3, previewImage: null, cartQuantity: 1, isOutOfStock: false}]}));
  await act(() => store.setState({agreeToTerms: false, agreeToPersonalData: false, selectedShippingPath: ['pickup'], selectedPaymentType: 'email_confirmation', shippingAddress: {...previousState.shippingAddress, firstName: 'Иван', lastName: 'Иванов', phone: '+79191234567', email: 'ivan@example.com'}}));
  await act(() => root.render(React.createElement(ReviewOrder)));
  const terms = document.querySelector<HTMLLabelElement>('label[for="agreeTerms"]')!;
  const personal = document.querySelector<HTMLLabelElement>('label[for="agreePersonalData"]')!;
  assert.match(terms.parentElement!.textContent!, /^Я принимаю условия\s+Пользовательского соглашения и Публичной оферты\s+и ознакомлен с\s+Политикой конфиденциальности$/);
  assert.match(personal.parentElement!.textContent!, /^Я даю\s+Согласие на обработку персональных данных$/);
  assert.equal(terms.parentElement!.querySelector('a[href="/privacy"]')?.getAttribute('target'), '_blank');
  assert.equal(terms.parentElement!.querySelector('a[href="/terms"]')?.getAttribute('target'), '_blank');
  assert.equal(personal.parentElement!.querySelector('a[href="/consent"]')?.getAttribute('target'), '_blank');
  const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes('Подтвердить заказ'))!;
  assert.equal(button.disabled, true);
  assert.equal(store.getState().validateStep(3), false);
  assert.equal(await store.getState().submitOrder(), false);
  await act(() => terms.click());
  assert.equal(store.getState().agreeToTerms, true);
  assert.equal(store.getState().agreeToPersonalData, false);
  assert.equal(button.disabled, true);
  assert.equal(await store.getState().submitOrder(), false);
  await act(() => {terms.click(); personal.click();});
  assert.equal(store.getState().agreeToTerms, false);
  assert.equal(store.getState().agreeToPersonalData, true);
  assert.equal(button.disabled, true);
  assert.equal(await store.getState().submitOrder(), false);
  await act(() => terms.click());
  assert.equal(store.getState().validateStep(3), true);
  assert.equal(button.disabled, false);
  await act(() => store.getState().resetOrderFlow());
  assert.equal(store.getState().agreeToTerms, false);
  assert.equal(store.getState().agreeToPersonalData, false);
  await act(() => useCartStore.setState({cartItems: previousCart}));
});
