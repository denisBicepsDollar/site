import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import type {Server} from 'node:http';
import jwt from 'jsonwebtoken';

process.env.CONNECTION_STRING = 'postgres://test:test@127.0.0.1:5432/test';
process.env.SECRET_KEY = 'http-test-secret';
process.env.LOG_LEVEL = 'silent';
const {createApp} = await import('@/app');

describe('HTTP middleware and authentication', () => {
  let server: Server;
  let base: string;
  before(async () => {
    await new Promise<void>((resolve) => { server = createApp().listen(0, '127.0.0.1', resolve); });
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    base = `http://127.0.0.1:${address.port}`;
  });
  after(async () => { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); });

  it('serves ping and propagates request IDs through 404 errors', async () => {
    const ping = await fetch(`${base}/health/ping`);
    assert.equal(ping.status, 200);
    assert.equal(await ping.json(), 'ok');
    const missing = await fetch(`${base}/not-found`, {headers: {'x-request-id': 'test-request'}});
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('x-request-id'), 'test-request');
    assert.equal((await missing.json() as any).request_id, 'test-request');
  });

  it('rejects missing, invalid and expired session cookies', async () => {
    const expired = jwt.sign({id: 1}, process.env.SECRET_KEY!, {expiresIn: -1});
    for (const cookie of ['', 'token=invalid', `token=${expired}`]) {
      const response = await fetch(`${base}/auth/v1/validation`, {headers: {cookie}});
      assert.equal(response.status, 401);
      assert.equal((await response.json() as any).status, 'error');
    }
    const admin = await fetch(`${base}/api/v1/admin/orders`);
    assert.equal(admin.status, 401);
  });

  it('accepts a valid cookie and prevents caching auth validation', async () => {
    const token = jwt.sign({id: 1}, process.env.SECRET_KEY!, {expiresIn: '1h'});
    const response = await fetch(`${base}/auth/v1/validation`, {headers: {cookie: `token=${token}`}});
    assert.equal(response.status, 200);
    assert.match(response.headers.get('cache-control')!, /no-store/);
    assert.equal(await response.json(), 'ok');
  });

  it('handles CORS allowlist and clears cookies on logout', async () => {
    const allowed = await fetch(`${base}/health/ping`, {headers: {origin: 'https://preview.e2b.app'}});
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://preview.e2b.app');
    assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true');
    const denied = await fetch(`${base}/health/ping`, {headers: {origin: 'https://attacker.example'}});
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
    const logout = await fetch(`${base}/auth/v1/logout`, {method: 'POST'});
    assert.match(logout.headers.get('set-cookie')!, /token=;.*HttpOnly/i);
    assert.match(logout.headers.get('cache-control')!, /no-store/);
  });
});
