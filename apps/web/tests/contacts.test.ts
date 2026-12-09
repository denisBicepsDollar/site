import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {sendContactMessage} from '../src/shared/api/contacts';
const originalFetch = globalThis.fetch;
after(() => {globalThis.fetch = originalFetch;});
const payload = {name: 'Иван', email: 'i@example.com', phone: '', message: 'Вопрос'};

test('contact API sends JSON and maps a successful response', async () => {
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /\/api\/v1\/contacts$/);
    assert.equal(init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(init?.body)), payload);
    return Response.json({status: 'ok', data: {id: '42', createdAt: '2026-01-01'}});
  };
  assert.deepEqual(await sendContactMessage(payload), {ok: true, data: {id: 42, createdAt: '2026-01-01'}});
});

test('contact API preserves validation errors and handles network failures', async () => {
  globalThis.fetch = async () => Response.json({code: 'VALIDATION_ERROR', message: 'Invalid', fields: {email: 'Invalid email'}}, {status: 400});
  assert.deepEqual(await sendContactMessage(payload), {ok: false, status: 400, code: 'VALIDATION_ERROR', message: 'Invalid', fields: {email: 'Invalid email'}});
  globalThis.fetch = async () => {throw new Error('offline');};
  const result = await sendContactMessage(payload);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 500);
});

test('contact API does not report success for a malformed response', async () => {
  globalThis.fetch = async () => Response.json({message: 'not a receipt'});
  const result = await sendContactMessage(payload);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 502);
});
