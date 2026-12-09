import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NextRequest} from 'next/server';
import {forwardedClient} from '../src/shared/api/forwarded-client';

test('forwards only a valid last proxy-provided IP to the backend', () => {
  const req = (value?: string) => new NextRequest('http://localhost/api/orders', {headers: value ? {'x-forwarded-for': value} : {}});
  assert.deepEqual(forwardedClient(req()), {});
  assert.deepEqual(forwardedClient(req('garbage')), {});
  assert.deepEqual(forwardedClient(req('1.1.1.1, 203.0.113.7')), {'X-Forwarded-For': '203.0.113.7'});
  assert.deepEqual(forwardedClient(req('2001:db8::1')), {'X-Forwarded-For': '2001:db8::1'});
});
