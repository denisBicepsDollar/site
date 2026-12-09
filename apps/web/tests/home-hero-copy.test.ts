import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('home hero uses the updated description and quality message without a claim about years', async () => {
  const source = await readFile(new URL('../src/pages-flat/home/ui/hero-view.tsx', import.meta.url), 'utf8');
  assert.match(source, /Комнатные растения и садовые культуры для жизни в окружении природы\.\s+Наполняем дом и участок живой красотой, свежестью и вдохновением каждый день\./);
  assert.match(source, /\["Выращиваем сами", "заботимся о качестве"\]/);
  assert.doesNotMatch(source, /12 лет|привезём за три часа/);
});
