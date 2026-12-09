import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {apiLimiter} from '@/middleware/rateLimiters';

test('the API limits forwarded clients separately and does not block shared SSR catalog requests', async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use('/api/', apiLimiter);
  app.use((_req, res) => res.sendStatus(200));
  const server = await new Promise<ReturnType<typeof app.listen>>(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address(); assert.ok(addr && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}/api/v1`;
  try {
    for (let i = 0; i < 501; i++) {
      const res = await fetch(`${base}/contacts`, {method: 'POST', headers: {'x-forwarded-for': '203.0.113.1'}});
      assert.equal(res.status, i === 500 ? 429 : 200);
    }
    assert.equal((await fetch(`${base}/contacts`, {method: 'POST', headers: {'x-forwarded-for': '203.0.113.2'}})).status, 200);
    assert.equal((await fetch(`${base}/products`, {headers: {'x-forwarded-for': '203.0.113.1'}})).status, 200);
    assert.equal((await fetch(`${base}/products/item`, {headers: {'x-forwarded-for': '203.0.113.1'}})).status, 200);
  } finally { await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve())); }
});
