import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');

test('small screens can wrap the home hero, contact grid and legal document headings', async () => {
  const hero = await source('../src/pages-flat/home/ui/hero-view.tsx');
  const contact = await source('../src/pages-flat/contact/ui/contact-page-content.tsx');
  const screen = await source('../src/pages-flat/contact/ui/contact-screen.tsx');
  const legal = await source('../src/shared/ui/legal/legal-document.tsx');
  assert.match(hero, /grid-cols-\[minmax\(0,1fr\)\]/);
  assert.match(hero, /text-\[clamp\(2\.4rem,9\.5vw,8rem\)\]/);
  assert.match(contact, /className: "md:col-span-2"/);
  assert.match(screen, /grid-cols-\[minmax\(0,1fr\)\]/);
  assert.match(legal, /hyphens-auto \[overflow-wrap:anywhere\]/);
});

test('mobile navigation and checkout actions fit without suppressing page scrolling', async () => {
  const header = await source('../src/widgets/header/ui/header.tsx');
  const menu = await source('../src/widgets/header/ui/mobile-menu.tsx');
  const payment = await source('../src/features/checkout/ui/payment-information.tsx');
  const review = await source('../src/features/checkout/ui/review-order.tsx');
  assert.match(header, /px-3 min-\[320px\]:px-5/);
  assert.match(menu, /min-h-0 flex-1 flex-col gap-1 overflow-y-auto/);
  assert.match(payment, /border-t flex-wrap justify-between/);
  assert.match(review, /border-t flex-wrap justify-between/);
});
