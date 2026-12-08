import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { ConsentContent } from "../src/pages-flat/legal/ui/consent-content";

test("consent page displays the supplied document and contact details", () => {
  const document = new JSDOM(renderToStaticMarkup(React.createElement(ConsentContent))).window.document;
  assert.equal(document.querySelector("h1")?.textContent, "Согласие на обработку персональных данных");
  assert.deepEqual([...document.querySelectorAll("section h2")].map(h => h.textContent), [
    "1. Перечень персональных данных, на обработку которых даётся согласие:",
    "2. Цели обработки персональных данных:",
    "3. Перечень действий с персональными данными:",
    "4. Срок действия и порядок отзыва согласия:",
  ]);
  const text = document.body.textContent!;
  for (const value of ["[ВСТАВЬТЕ ФИО ПОЛНОСТЬЮ]", "[ВСТАВЬТЕ ИНН]", "на серверах на территории РФ", "ООО «СДЭК-Глобал»", "платёжным агентам", "до момента его отзыва мной"]) assert.ok(text.includes(value), value);
  assert.equal(document.querySelector('a[href="mailto:info@zelenyeusy.ru"]')?.textContent, "info@zelenyeusy.ru");
  assert.equal(document.querySelector('a[href="https://zelenyeusy.ru"]')?.textContent, "https://zelenyeusy.ru");
  assert.equal(document.querySelectorAll('nav[aria-label="Содержание документа"] a').length, 4);
  assert.doesNotMatch(text, /Обновлено:/);
});
