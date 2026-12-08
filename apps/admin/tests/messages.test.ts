import {test, after} from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import React, {act} from "react";

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url: 'http://localhost/dashboard/messages', pretendToBeVisual: true});
Object.assign(globalThis, {React, window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node, getComputedStyle: dom.window.getComputedStyle, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true});
const {createRoot} = await import("react-dom/client");
const {MemoryRouter, Routes, Route} = await import("react-router-dom");
const {QueryClient, QueryClientProvider} = await import("@tanstack/react-query");
const {MessagesTablePage} = await import("../src/features/messages/message-list-page");
const {MessagesListPage} = await import("../src/features/messages/message-content");
const {messagesApi} = await import("../src/shared/api/messages/messagesApi");
const root = createRoot(document.getElementById("root")!);
const original = messagesApi.list;
const data = [
  {id: 2, name: 'Елена', email: 'elena@example.com', phone: '79190000000', message: 'Текст обращения\nВторая строка', createdAt: '2026-01-02T12:00:00Z'},
  {id: 1, name: null, email: null, phone: '79281111111', message: 'Другой вопрос', createdAt: '2026-01-01T12:00:00Z'},
];
after(async () => {messagesApi.list = original; await act(() => root.unmount()); dom.window.close();});
const wait = () => act(async () => {await new Promise(resolve => setTimeout(resolve, 60));});
const renderApp = async (path = '/dashboard/messages') => {
  const client = new QueryClient({defaultOptions: {queries: {retry: false, gcTime: 0}}});
  await act(() => root.render(React.createElement(QueryClientProvider, {client}, React.createElement(MemoryRouter, {key: path, initialEntries: [path]}, React.createElement(Routes, null,
    React.createElement(Route, {path: '/dashboard/messages', element: React.createElement(MessagesTablePage)}),
    React.createElement(Route, {path: '/dashboard/messages/:id', element: React.createElement(MessagesListPage)}))))));
  await wait();
  return client;
};

test('table shows count, searches contact details, and opens full message', async () => {
  messagesApi.list = async () => data;
  const client = await renderApp();
  try {
    assert.match(document.body.textContent!, /Все2/);
    const search = document.querySelector<HTMLInputElement>('input[placeholder="Поиск..."]')!;
    await act(() => {Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(search, 'elena@example.com'); search.dispatchEvent(new dom.window.Event('input', {bubbles: true}));});
    assert.match(document.body.textContent!, /Елена/);
    assert.doesNotMatch(document.body.textContent!, /Другой вопрос/);
    await act(() => {document.querySelector<HTMLAnchorElement>('a[href="/dashboard/messages/2"]')!.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true, cancelable: true, button: 0}));});
    assert.match(document.body.textContent!, /Обращение #2/);
    assert.match(document.body.textContent!, /Текст обращения\s*Вторая строка/);
    assert.match(document.body.textContent!, /elena@example.com/);
    await act(() => {Array.from(document.querySelectorAll('button')).find(el => el.textContent === 'Все сообщения')!.click();});
    assert.ok(document.querySelector('a[href="/dashboard/messages/2"]'));
  } finally {client.clear();}
});

test('direct message link and missing message show the right content', async () => {
  messagesApi.list = async () => data;
  let client = await renderApp('/dashboard/messages/1');
  assert.match(document.body.textContent!, /Обращение #1/);
  assert.match(document.body.textContent!, /Другой вопрос/);
  client.clear();
  client = await renderApp('/dashboard/messages/999');
  assert.match(document.body.textContent!, /Обращение не найдено/);
  client.clear();
});

test('list displays loading errors and retry succeeds', async () => {
  let fail = true;
  messagesApi.list = async () => {if (fail) throw new Error('Сеть недоступна'); return data;};
  const client = await renderApp();
  try {
    assert.match(document.querySelector('[role="alert"]')!.textContent!, /Сеть недоступна/);
    fail = false;
    await act(() => {Array.from(document.querySelectorAll('button')).find(el => el.textContent === 'Повторить')!.click();});
    await wait();
    assert.ok(document.querySelector('a[href="/dashboard/messages/2"]'));
  } finally {client.clear();}
});
