import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React, {act} from 'react';
import {readFile} from 'node:fs/promises';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url:'http://localhost/', pretendToBeVisual:true});
Object.assign(globalThis, {React, self:dom.window, window:dom.window, document:dom.window.document, HTMLElement:dom.window.HTMLElement, Element:dom.window.Element, Node:dom.window.Node, getComputedStyle:dom.window.getComputedStyle, requestAnimationFrame:dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame:dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT:true});
let CookieBanner: typeof import('../src/widgets/cookie-banner').CookieBanner;
let createRoot: typeof import('react-dom/client').createRoot;
let root: import('react-dom/client').Root;
const mount = async () => {root = createRoot(document.getElementById('root')!); await act(() => root.render(React.createElement(CookieBanner)));};
before(async () => {require.extensions['.css'] = () => {}; ({CookieBanner} = await import('../src/widgets/cookie-banner')); ({createRoot} = await import('react-dom/client'));});
after(async () => {if (root) await act(() => root.unmount()); dom.window.close();});

test('cookie notice shows until accepted and remembers acceptance on a new mount', async () => {
  dom.window.localStorage.clear();
  await mount();
  const banner = document.querySelector('section[aria-label="Уведомление об использовании файлов cookie"]')!;
  assert.match(banner.textContent!, /Яндекс.Метрика/);
  assert.ok(banner.querySelector('a[href="/privacy"]'));
  assert.equal(dom.window.localStorage.getItem('cookie-notice-accepted'), null);
  await act(() => (banner.querySelector('button') as HTMLButtonElement).click());
  assert.equal(dom.window.localStorage.getItem('cookie-notice-accepted'), 'yes');
  assert.equal(document.querySelector('section[aria-label="Уведомление об использовании файлов cookie"]'), null);
  await act(() => root.unmount());
  await mount();
  assert.equal(document.querySelector('section[aria-label="Уведомление об использовании файлов cookie"]'), null);
});

test('cookie notice remains usable when local storage is blocked', async () => {
  await act(() => root.unmount());
  const original = Object.getOwnPropertyDescriptor(dom.window, 'localStorage')!;
  Object.defineProperty(dom.window, 'localStorage', {configurable: true, get() {throw new Error('storage blocked');}});
  try {
    await mount();
    const button = document.querySelector<HTMLButtonElement>('section[aria-label="Уведомление об использовании файлов cookie"] button')!;
    assert.ok(button);
    await act(() => button.click());
    assert.equal(document.querySelector('section[aria-label="Уведомление об использовании файлов cookie"]'), null);
  } finally {Object.defineProperty(dom.window, 'localStorage', original);}
});

test('store phone is absent from public contact sections and legacy static pages', async () => {
  const paths = [
    '../src/widgets/header/ui/header.tsx', '../src/widgets/footer/ui/footer.tsx',
    '../src/pages-flat/contact/ui/contact-page-content.tsx', '../src/pages-flat/legal/ui/privacy-policy-content.tsx',
    '../src/pages-flat/legal/ui/user-agreement-content.tsx', '../../shop/contacts/index.html',
    '../../shop/ps/index.html', '../../shop/privacy/index.html',
  ];
  const compactPhone = ['7919', '2926324'].join('');
  for (const path of paths) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.ok(!source.replace(/\D/g, '').includes(compactPhone), path);
  }
});
