import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {JSDOM} from 'jsdom';
import {PrivacyPolicyContent} from '../src/pages-flat/legal/ui/privacy-policy-content';

test('new privacy policy renders its complete numbered structure and preserves operator placeholders', () => {
  const markup = renderToStaticMarkup(React.createElement(PrivacyPolicyContent));
  const document = new JSDOM(markup).window.document;
  assert.equal(document.querySelector('h1')?.textContent, 'Политика конфиденциальности и обработки персональных данных');
  assert.match(document.body.textContent!, /Обновлено: 9 декабря 2026 года/);
  const sections = [...document.querySelectorAll('section')];
  assert.deepEqual(sections.map(section => section.querySelector('h2')?.textContent), [
    '1. Общие положения',
    '2. Категории субъектов, состав и цели обработки персональных данных',
    '3. Порядок, условия, локализация и сроки обработки персональных данных',
    '4. Использование файлов cookie',
    '5. Меры по защите данных и порядок реагирования на инциденты',
    '6. Права Пользователя и порядок обращения',
    '7. Заключительные положения',
  ]);
  const text = document.body.textContent!;
  for (const clause of ['1.1.', '1.2.', '1.3.', '1.4.', '2.1.', '3.1.', '3.2.', '3.3.', '3.4.', '3.5.', '4.1.', '4.2.', '4.3.', '5.1.', '5.2.', '6.1.', '6.2.', '6.3.', '7.1.', '7.2.', '7.3.']) {
    assert.ok(text.includes(clause), `missing ${clause}`);
  }
  assert.equal((text.match(/\[ВСТАВЬТЕ ФИО ПОЛНОСТЬЮ\]/g) ?? []).length, 2);
  assert.equal((text.match(/\[ВСТАВЬТЕ ИНН\]/g) ?? []).length, 2);
  for (const phrase of ['Цель 1:', 'Цель 2:', 'Цель 3:', 'Яндекс.Метрика', 'в течение 24 часов', 'в течение 72 часов', 'в течение 30 календарных дней']) assert.ok(text.includes(phrase), phrase);
  assert.equal(document.querySelector('a[href="mailto:info@zelenyeusy.ru"]')?.textContent, 'info@zelenyeusy.ru');
  assert.equal(document.querySelector('a[href^="tel:"]'), null);
  assert.equal(document.querySelectorAll('nav[aria-label="Содержание документа"] a').length, 7);
});
