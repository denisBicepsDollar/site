import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {NextRequest} from 'next/server';
import {POST} from '../src/app/api/contacts/route';
const original = globalThis.fetch;
const previousBackend = process.env.BACKEND_URL;
after(() => {globalThis.fetch = original; if (previousBackend === undefined) delete process.env.BACKEND_URL; else process.env.BACKEND_URL = previousBackend;});
const request = (body: string) => new NextRequest('http://example.test/api/contacts', {method: 'POST', headers: {'Content-Type': 'application/json'}, body});

test('proxy forwards JSON and preserves successful and validation responses', async () => {
  process.env.BACKEND_URL = 'http://api:3000';
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), 'http://api:3000/api/v1/contacts');
    assert.deepEqual(JSON.parse(String(options?.body)), {message: 'Вопрос', email: 'a@b.ru'});
    return Response.json({status: 'ok', data: {id: 1}}, {status: 201});
  };
  let response = await POST(request(JSON.stringify({message: 'Вопрос', email: 'a@b.ru'})));
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {status: 'ok', data: {id: 1}});
  globalThis.fetch = async () => Response.json({code: 'VALIDATION_ERROR', fields: {message: 'Ошибка'}}, {status: 400});
  response = await POST(request('{}'));
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {code: 'VALIDATION_ERROR', fields: {message: 'Ошибка'}});
});

test('proxy rejects malformed request and handles unavailable or malformed upstream', async () => {
  let response = await POST(request('not json'));
  assert.equal(response.status, 400);
  globalThis.fetch = async () => new Response('invalid', {status: 200});
  response = await POST(request('{}'));
  assert.equal(response.status, 502);
  globalThis.fetch = async () => {throw new Error('offline');};
  response = await POST(request('{}'));
  assert.equal(response.status, 500);
  assert.equal((await response.json()).code, 'BACKEND_UNAVAILABLE');
});
