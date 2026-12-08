import {test, after} from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import React, {act} from "react";

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url: 'http://localhost/dashboard/orders', pretendToBeVisual: true});
Object.assign(globalThis, {React, window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node, getComputedStyle: dom.window.getComputedStyle, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true});
const {createRoot} = await import("react-dom/client");
const {MemoryRouter} = await import("react-router-dom");
const {DataTable} = await import("../src/shared/ui/data-table/data-table");
const {createOrderColumns} = await import("../src/features/orders/list/model/columns");
const {orderDeleteDescription} = await import("../src/features/orders/list/model/delete-description");
const root = createRoot(document.getElementById("root")!);
after(async () => {await act(() => root.unmount()); dom.window.close();});

const rows = Array.from({length: 12}, (_, i) => {
  const id = 12 - i;
  return {
    id, orderNumber: `ORD-2026-${String(id).padStart(5, '0')}`, status: id % 2 ? 'new' : 'completed',
    createdAt: '2026-01-01T12:00:00Z', customer: {name: `Клиент ${id}`, phone: '', email: ''},
    items: [], summary: {totalPrice: id * 100}, payment: {status: 'Ожидает оплаты'},
  };
});
const displayed = () => Array.from(document.querySelectorAll('tbody tr'))
  .map(row => row.textContent?.match(/ORD-2026-\d{5}/)?.[0]).filter(Boolean);
const button = (text: string) => Array.from(document.querySelectorAll('button')).find(el => el.textContent?.trim() === text)!;

test('order table sorts numerically across the full dataset before pagination', async () => {
  await act(() => root.render(React.createElement(MemoryRouter, {initialEntries: ['/dashboard/orders']},
    React.createElement(DataTable, {data: rows, columns: createOrderColumns({onDeleteOrder: () => {}})}))));
  assert.equal(displayed().length, 8);
  await act(() => {button('Заказ').click();});
  assert.deepEqual(displayed().map(value => Number(value!.slice(-5))), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(button('Заказ').closest('th')?.getAttribute('aria-sort'), 'ascending');
  await act(() => {button('Вперёд').click();});
  assert.deepEqual(displayed().map(value => Number(value!.slice(-5))), [9, 10, 11, 12]);
  await act(() => {button('Заказ').click();});
  assert.deepEqual(displayed().map(value => Number(value!.slice(-5))), [12, 11, 10, 9, 8, 7, 6, 5]);
  assert.equal(button('Заказ').closest('th')?.getAttribute('aria-sort'), 'descending');
  await act(() => {button('Сумма').click();});
  assert.deepEqual(displayed().map(value => Number(value!.slice(-5))), [12, 11, 10, 9, 8, 7, 6, 5]);
  await act(() => {button('Сумма').click();});
  assert.deepEqual(displayed().map(value => Number(value!.slice(-5))), [1, 2, 3, 4, 5, 6, 7, 8]);
  const search = document.querySelector<HTMLInputElement>('input[placeholder="Поиск..."]')!;
  await act(() => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(search, 'Клиент 1');
    search.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  });
  assert.deepEqual(displayed().map(value => Number(value!.slice(-5))), [1, 10, 11, 12]);
  const completedTab = Array.from(document.querySelectorAll<HTMLElement>('[role="tab"]')).find(el => el.textContent?.includes('Завершён'))!;
  await act(() => {completedTab.click();});
  assert.deepEqual(displayed().map(value => Number(value!.slice(-5))), [10, 12]);
});

test('pagination moves back when deletion removes the last row on a page', async () => {
  const columns = createOrderColumns({onDeleteOrder: () => {}});
  const renderRows = (data: typeof rows) => React.createElement(MemoryRouter, {key: 'pagination-test', initialEntries: ['/dashboard/orders']}, React.createElement(DataTable, {data, columns}));
  await act(() => root.render(renderRows(rows.slice(0, 9))));
  await act(() => {button('Вперёд').click();});
  assert.equal(displayed().length, 1);
  await act(() => root.render(renderRows(rows.slice(0, 8))));
  assert.equal(displayed().length, 8);
  assert.match(document.body.textContent!, /Страница 1 из 1/);
});

test('confirmation explains stock handling for unfinished and final orders', () => {
  assert.match(orderDeleteDescription('ORD-1', 'processing'), /остатки.*восстановлены/i);
  assert.match(orderDeleteDescription('ORD-1', 'cancelled'), /не изменятся/i);
  assert.match(orderDeleteDescription('ORD-1', 'completed'), /не изменятся/i);
});

test('delete from the order list requires confirmation and refreshes the list', async () => {
  const {QueryClient, QueryClientProvider} = await import('@tanstack/react-query');
  const {ordersApi} = await import('../src/shared/api/orders/ordersApi');
  const {OrdersListPage} = await import('../src/features/orders/order-list-page');
  const previousList = ordersApi.list;
  const previousRemove = ordersApi.remove;
  let available = [...rows.slice(0, 1)];
  const removed: Array<{id: number; status: string}> = [];
  (ordersApi as any).list = async () => available;
  (ordersApi as any).remove = async (id: number, status: string) => {removed.push({id, status}); available = available.filter(item => item.id !== id);};
  const client = new QueryClient({defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false, gcTime: 0}}});
  try {
    await act(async () => {
      root.render(React.createElement(QueryClientProvider, {client}, React.createElement(MemoryRouter, {initialEntries: ['/dashboard/orders']}, React.createElement(OrdersListPage))));
    });
    await act(async () => {await new Promise(resolve => setTimeout(resolve, 50));});
    const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-label="Действия со строкой"]')!;
    assert.ok(trigger());
    await act(() => {trigger().click();});
    await act(() => {Array.from(document.querySelectorAll('[role="menuitem"]')).find(item => item.textContent?.includes('Удалить заказ'))!.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true}));});
    assert.deepEqual(removed, []);
    assert.match(document.body.textContent!, /без возможности восстановления/);
    await act(() => {button('Отмена').click();});
    assert.deepEqual(removed, []);
    await act(() => {trigger().click();});
    await act(() => {Array.from(document.querySelectorAll('[role="menuitem"]')).find(item => item.textContent?.includes('Удалить заказ'))!.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true}));});
    await act(async () => {button('Удалить').click(); await new Promise(resolve => setTimeout(resolve, 50));});
    assert.deepEqual(removed, [{id: 12, status: 'completed'}]);
    assert.deepEqual(displayed(), []);
  } finally {
    ordersApi.list = previousList;
    ordersApi.remove = previousRemove;
    client.clear();
  }
});

test('a failed deletion leaves the order visible and shows the error', async () => {
  const {QueryClient, QueryClientProvider} = await import('@tanstack/react-query');
  const {ordersApi} = await import('../src/shared/api/orders/ordersApi');
  const {OrdersListPage} = await import('../src/features/orders/order-list-page');
  const previousList = ordersApi.list;
  const previousRemove = ordersApi.remove;
  (ordersApi as any).list = async () => [rows[0]];
  (ordersApi as any).remove = async () => {throw new Error('Ошибка удаления');};
  const client = new QueryClient({defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false, gcTime: 0}}});
  try {
    await act(() => root.render(React.createElement(QueryClientProvider, {client}, React.createElement(MemoryRouter, {initialEntries: ['/dashboard/orders']}, React.createElement(OrdersListPage)))));
    await act(async () => {await new Promise(resolve => setTimeout(resolve, 50));});
    await act(() => {document.querySelector<HTMLButtonElement>('button[aria-label="Действия со строкой"]')!.click();});
    await act(() => {Array.from(document.querySelectorAll('[role="menuitem"]')).find(item => item.textContent?.includes('Удалить заказ'))!.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true}));});
    await act(async () => {button('Удалить').click(); await new Promise(resolve => setTimeout(resolve, 50));});
    assert.match(document.querySelector('[role="alert"]')!.textContent!, /Ошибка удаления/);
    assert.equal(displayed().length, 1);
  } finally {
    ordersApi.list = previousList;
    ordersApi.remove = previousRemove;
    client.clear();
  }
});
