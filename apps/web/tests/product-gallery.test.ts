import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import React, {act, useState} from 'react';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url: 'http://localhost/products/plant', pretendToBeVisual: true});
Object.assign(globalThis, {
  IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
  React, window: dom.window, document: dom.window.document,
  HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle, MutationObserver: dom.window.MutationObserver,
  requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
  cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true,
});
let ProductGallery: typeof import('../src/pages-flat/product/ui/product-gallery').ProductGallery;
let root: import('react-dom/client').Root;
before(async () => {
  const {createRoot} = await import('react-dom/client');
  ({ProductGallery} = await import('../src/pages-flat/product/ui/product-gallery'));
  root = createRoot(document.getElementById('root')!);
});
after(async () => {if (root) await act(() => root.unmount()); dom.window.close();});
const photos = ['/first.jpg', '/second.jpg', '/third.jpg'];
function Harness({images = photos}: {images?: string[]}) {
  const [activeImage, setActiveImage] = useState(images[0]);
  return React.createElement(ProductGallery, {name: 'Монстера', images, activeImage, onSelectImage: setActiveImage});
}
const click = async (selector: string) => act(() => {
  const el = document.querySelector<HTMLButtonElement>(selector); assert.ok(el, selector); el.click();
});
const key = async (key: string) => act(() => {
  document.activeElement?.dispatchEvent(new dom.window.KeyboardEvent('keydown', {key, bubbles: true}));
});
const viewerImage = () => document.querySelector<HTMLImageElement>('[role="dialog"] img[draggable="false"]');

test('opens selected image and navigates in both directions, thumbnails and Escape', async () => {
  await act(() => root.render(React.createElement(Harness)));
  await click('[aria-label="Фото 2"]');
  const trigger = document.querySelector<HTMLButtonElement>('[aria-label="Увеличить фото товара Монстера"]')!;
  trigger.focus();
  await click('[aria-label="Увеличить фото товара Монстера"]');
  assert.equal(viewerImage()?.getAttribute('src'), photos[1]);
  assert.match(document.querySelector('[role="dialog"]')!.textContent!, /2 \/ 3/);
  await click('[aria-label="Следующее фото"]');
  assert.equal(viewerImage()?.getAttribute('src'), photos[2]);
  await key('ArrowRight');
  assert.equal(viewerImage()?.getAttribute('src'), photos[0]);
  await key('ArrowLeft');
  assert.equal(viewerImage()?.getAttribute('src'), photos[2]);
  await click('[aria-label="Открыть фото 2"]');
  assert.equal(viewerImage()?.getAttribute('src'), photos[1]);
  await key('Escape');
  assert.equal(document.querySelector('[role="dialog"]'), null);
  assert.equal(document.activeElement, trigger);
  assert.equal(document.querySelector('[aria-label="Фото 2"]')?.getAttribute('aria-pressed'), 'true');
});

test('handles image errors, close button and a single photo', async () => {
  await act(() => root.render(React.createElement(Harness, {key: 'single', images: ['/broken.jpg']})));
  await click('[aria-label="Увеличить фото товара Монстера"]');
  assert.equal(document.querySelector('[aria-label="Следующее фото"]'), null);
  assert.match(document.querySelector('[role="dialog"]')!.textContent!, /1 \/ 1/);
  await act(() => viewerImage()!.dispatchEvent(new dom.window.Event('error')));
  assert.match(document.querySelector('[role="dialog"]')!.textContent!, /Не удалось загрузить фото/);
  await click('[aria-label="Закрыть просмотр"]');
  assert.equal(document.querySelector('[role="dialog"]'), null);
});

test('collects and deduplicates product and all variant images in the selected order', async () => {
  const {collectProductGalleryImages, DEFAULT_PRODUCT_IMAGE} = await import('../src/pages-flat/product/ui/product-gallery-images');
  const variant1 = {id: 'a', name: 'A', price: 1, stock: 1, previewImage: '/a.jpg', images: ['/a.jpg', '/a2.jpg']};
  const variant2 = {id: 'b', name: 'B', price: 1, stock: 1, previewImage: '/b.jpg', images: ['/b2.jpg']};
  const product = {id: 'p', name: 'Plant', price: 1, stock: 1, previewImage: '/cover.jpg', images: ['/cover.jpg', '/a.jpg']};
  assert.deepEqual(collectProductGalleryImages(product, variant1, [variant1, variant2], false), ['/cover.jpg', '/a.jpg', '/a2.jpg', '/b.jpg', '/b2.jpg']);
  assert.deepEqual(collectProductGalleryImages(product, variant2, [variant1, variant2], true), ['/b.jpg', '/b2.jpg', '/cover.jpg', '/a.jpg', '/a2.jpg']);
  assert.deepEqual(collectProductGalleryImages({...product, previewImage: DEFAULT_PRODUCT_IMAGE, images: []}, undefined, [variant1], false), ['/a.jpg', '/a2.jpg']);
  assert.deepEqual(collectProductGalleryImages(null, undefined, [], false), [DEFAULT_PRODUCT_IMAGE]);
});

test('supports horizontal swipes and closes on the empty stage', async () => {
  await act(() => root.render(React.createElement(Harness, {key: 'swipe'})));
  await click('[aria-label="Увеличить фото товара Монстера"]');
  const stage = viewerImage()!.parentElement!.parentElement!;
  const touch = async (type: string, x: number, y: number) => act(() => {
    const event = new dom.window.Event(type, {bubbles: true});
    Object.defineProperty(event, 'changedTouches', {value: [{clientX: x, clientY: y}]});
    stage.dispatchEvent(event);
  });
  await touch('touchstart', 200, 100); await touch('touchend', 100, 105);
  assert.equal(viewerImage()?.getAttribute('src'), photos[1]);
  await touch('touchstart', 100, 200); await touch('touchend', 105, 100);
  assert.equal(viewerImage()?.getAttribute('src'), photos[1]);
  await act(() => stage.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true})));
  assert.equal(document.querySelector('[role="dialog"]'), null);
});

test('viewer constrains the image inside a definite-size stage', async () => {
  await act(() => root.render(React.createElement(Harness, {key: 'bounds'})));
  await click('[aria-label="Увеличить фото товара Монстера"]');
  const image = viewerImage()!;
  const frame = image.parentElement!;
  assert.match(frame.className, /absolute/);
  assert.match(frame.className, /inset-y-0/);
  assert.match(frame.className, /overflow-hidden/);
  assert.match(image.className, /max-h-full/);
  assert.match(image.className, /max-w-full/);
  assert.match(image.className, /object-contain/);
  const preview = document.querySelector('[aria-label^="Увеличить фото"] img')!;
  assert.match(preview.className, /h-full/);
  assert.match(preview.className, /w-full/);
  assert.match(preview.className, /object-cover/);
  await click('[aria-label="Закрыть просмотр"]');
});
