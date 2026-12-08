import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React, {act} from 'react';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url: 'http://localhost/contact', pretendToBeVisual: true});
Object.assign(globalThis, {React, self: dom.window, window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, HTMLFormElement: dom.window.HTMLFormElement, HTMLInputElement: dom.window.HTMLInputElement, HTMLTextAreaElement: dom.window.HTMLTextAreaElement, Element: dom.window.Element, Node: dom.window.Node, getComputedStyle: dom.window.getComputedStyle, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true});
let ContactPageContent: typeof import('../src/pages-flat/contact/ui/contact-page-content').ContactPageContent;
let root: import('react-dom/client').Root;
before(async () => {
  require.extensions['.css'] = () => {}; // Styles are not needed in the DOM test.
  const {createRoot} = await import('react-dom/client');
  ({ContactPageContent} = await import('../src/pages-flat/contact/ui/contact-page-content'));
  root = createRoot(document.getElementById('root')!);
});
const originalFetch = globalThis.fetch;
after(async () => {globalThis.fetch = originalFetch; if (root) await act(() => root.unmount()); dom.window.close();});
const field = (id: string) => document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement;
const setValue = async (id: string, value: string) => act(() => {
  const el = field(id);
  const proto = el instanceof dom.window.HTMLTextAreaElement ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
});
const submit = async () => act(() => {document.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', {bubbles: true, cancelable: true}));});

test('form validates, sends via browser proxy, blocks editing while sending and clears on success', async () => {
  await act(() => root.render(React.createElement(ContactPageContent)));
  await submit();
  assert.match(document.querySelector('[role="alert"]')!.textContent!, /Напишите сообщение/);
  await setValue('contact-email', 'buyer@example.com');
  await setValue('contact-message', 'Есть ли монстера?');
  let resolveFetch!: (response: Response) => void;
  let request: {url: string; body: any} | undefined;
  globalThis.fetch = (url, options) => {
    request = {url: String(url), body: JSON.parse(String(options?.body))};
    return new Promise<Response>(resolve => {resolveFetch = resolve;});
  };
  const label = document.querySelector<HTMLLabelElement>('label[for="contact-consent"]')!;
  assert.match(label.parentElement!.textContent!, /^Я даю\s+Согласие на обработку персональных данных\s+и ознакомлен с\s+Политикой конфиденциальности$/);
  assert.ok(label.parentElement!.querySelector('a[href="/consent"]'));
  assert.ok(label.parentElement!.querySelector('a[href="/privacy"]'));
  assert.equal(document.querySelector<HTMLInputElement>('#contact-consent')?.checked, false);
  await submit();
  assert.equal(request, undefined);
  assert.match(document.querySelector('[role="alert"]')!.textContent!, /Необходимо согласие/);
  await act(() => label.click());
  await submit();
  assert.equal(request?.url, '/api/contacts');
  assert.equal(request?.body.message, 'Есть ли монстера?');
  assert.equal(field('contact-message').disabled, true);
  assert.equal(document.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled, true);
  await act(async () => {resolveFetch(Response.json({status: 'ok', data: {id: 42, createdAt: '2026-01-01'}}, {status: 201})); await new Promise(resolve => setTimeout(resolve, 0));});
  assert.match(document.querySelector('[role="status"]')!.textContent!, /Сообщение отправлено.*42/);
  assert.equal(field('contact-message').value, '');
  assert.equal(field('contact-email').value, '');
  assert.equal(document.querySelector<HTMLInputElement>('#contact-consent')?.checked, false);
});

test('form keeps entered data and shows server validation or network errors', async () => {
  await setValue('contact-email', 'buyer@example.com');
  await setValue('contact-message', 'Вопрос про растение');
  await act(() => document.querySelector<HTMLLabelElement>('label[for="contact-consent"]')!.click());
  globalThis.fetch = async () => Response.json({code: 'VALIDATION_ERROR', message: 'Ошибка сервера', fields: {message: 'Некорректное сообщение'}}, {status: 400});
  await submit();
  await act(async () => {await new Promise(resolve => setTimeout(resolve, 0));});
  assert.match(document.querySelector('[role="alert"]')!.textContent!, /Ошибка сервера/);
  assert.match(document.body.textContent!, /Некорректное сообщение/);
  assert.equal(field('contact-message').value, 'Вопрос про растение');
  globalThis.fetch = async () => {throw new Error('offline');};
  await submit();
  await act(async () => {await new Promise(resolve => setTimeout(resolve, 0));});
  assert.match(document.querySelector('[role="alert"]')!.textContent!, /Не удалось соединиться/);
  assert.equal(field('contact-email').value, 'buyer@example.com');
});
