import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {JSDOM} from 'jsdom';
import {UserAgreementContent} from '../src/pages-flat/legal/ui/user-agreement-content';

test('agreement and public offer renders all sections, clauses and operator details', () => {
  const document = new JSDOM(renderToStaticMarkup(React.createElement(UserAgreementContent))).window.document;
  assert.equal(document.querySelector('h1')?.textContent, 'Пользовательское соглашение и Публичная оферта');
  const text = document.body.textContent!;
  assert.match(text, /Обновлено: 9 декабря 2026 года/);
  assert.deepEqual([...document.querySelectorAll('section h2')].map(h => h.textContent), [
    '1. Термины и стороны соглашения', '2. Общие положения и акцепт оферты',
    '3. Оформление Заказа', '4. Оплата и доставка',
    '5. Отказ от Заказа, возврат и обмен Товара',
    '6. Интеллектуальная собственность и правила пользования Сайтом',
    '7. Разрешение споров и прочие условия', '8. Реквизиты и контакты Продавца',
  ]);
  for (const [section, count] of [[1,4], [2,5], [3,4], [4,5], [5,6], [6,4], [7,3]]) {
    for (let clause = 1; clause <= count; clause++) assert.ok(text.includes(`${section}.${clause}.`));
  }
  for (const value of ['[ВСТАВЬТЕ ФИО ПОЛНОСТЬЮ]', '[ВСТАВЬТЕ ИНН]', '[ВСТАВЬТЕ ГОРОД/РЕГИОН, например: г. Краснодар]', '[ВСТАВЬТЕ ИНДЕКС И ПОЧТОВЫЙ АДРЕС ИЛИ А/Я]', 'Постановлением Правительства РФ от 30.05.2026 № 657', 'оплата Покупателем подтверждённого Продавцом Заказа', 'отдельных отметок', 'памятка Покупателя']) assert.ok(text.includes(value), value);
  assert.equal(document.querySelectorAll('nav[aria-label="Содержание документа"] a').length, 8);
  assert.ok(document.querySelector('a[href="/privacy"]'));
  assert.ok(document.querySelector('a[href="mailto:info@zelenyeusy.ru"]'));
  assert.equal(document.querySelector('a[href^="tel:"]'), null);
});
