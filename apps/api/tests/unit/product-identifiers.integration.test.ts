import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import type {Server} from 'node:http';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import jwt from 'jsonwebtoken';

process.env.CONNECTION_STRING ??= 'postgres://test:test@127.0.0.1:5432/test';
process.env.SECRET_KEY = 'product-identifiers-integration';
process.env.LOG_LEVEL = 'silent';
const {relations} = await import('@drizzle/relations');
const {default: db} = await import('@/db/index');
const {createApp} = await import('@/app');

describe('Generated product identifiers', () => {
  let pg: PGlite;
  let server: Server;
  let base: string;
  let cookie: string;
  const original = {transaction: db.transaction, findFirst: db.query.productsInProducts.findFirst};
  before(async () => {
    pg = new PGlite();
    await pg.exec(await readFile(new URL('../../../../infra/db-init/backup.sql', import.meta.url), 'utf8'));
    const testDb = drizzle({client: pg, relations});
    (db as any).transaction = testDb.transaction.bind(testDb);
    (db.query.productsInProducts as any).findFirst = testDb.query.productsInProducts.findFirst.bind(testDb.query.productsInProducts);
    await new Promise<void>(resolve => {server = createApp().listen(0, '127.0.0.1', resolve);});
    const address = server.address(); assert.ok(address && typeof address === 'object');
    base = `http://127.0.0.1:${address.port}`;
    cookie = `token=${jwt.sign({id: 'admin'}, process.env.SECRET_KEY!)}`;
  });
  after(async () => {
    (db as any).transaction = original.transaction;
    (db.query.productsInProducts as any).findFirst = original.findFirst;
    if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (pg) await pg.close();
  });
  const save = (method: 'POST' | 'PATCH', id: string, extra: Record<string, unknown> = {}) => fetch(`${base}/api/v1/admin/products${id ? `/${id}` : ''}`, {
    method, headers: {'Content-Type': 'application/json', cookie},
    body: JSON.stringify({name: 'Кизильник блестящий', category: 'outdoor', type: 'cotoneaster', subtypeCode: 'lucidus', price: 100, variants: [], ...extra}),
  });

  it('uses transliterated name and the same three-digit SKU suffix, preserving identifiers on edits', async () => {
    const response = await save('POST', ''); assert.equal(response.status, 201);
    const {data} = await response.json() as {data: {id: string; sku: string; slug: string}};
    assert.equal(data.sku, 'COT-LUC-001');
    assert.equal(data.slug, 'kizilnik-blestyashchii-cot-luc-001');
    const edit = await save('PATCH', data.id, {name: 'Новое название', type: 'another', subtypeCode: 'different'});
    assert.equal(edit.status, 200);
    const updated = (await edit.json() as {data: {sku: string; slug: string}}).data;
    assert.equal(updated.sku, data.sku); assert.equal(updated.slug, data.slug);
    const second = await save('POST', '', {name: 'Другой товар', type: 'co1-toneaster', subtypeCode: 'l-1-uc'});
    assert.equal(second.status, 201);
    const other = (await second.json() as {data: {sku: string; slug: string}}).data;
    assert.equal(other.sku, 'COT-LUC-002'); assert.equal(other.slug, 'drugoi-tovar-cot-luc-002');
  });

  it('skips existing case-insensitive SKU and slug collisions without modifying old records', async () => {
    await pg.exec(`INSERT INTO products.products (name, sku, slug) VALUES
      ('Старый slug', 'OLD-ITEM', 'kizilnik-blestyashchii-cot-luc-003'),
      ('Старый sku', 'cot-luc-004', 'old-product');`);
    const response = await save('POST', ''); assert.equal(response.status, 201);
    const {data} = await response.json() as {data: {sku: string; slug: string}};
    assert.equal(data.sku, 'COT-LUC-005');
    assert.equal(data.slug, 'kizilnik-blestyashchii-cot-luc-005');
    assert.equal((await pg.query("SELECT sku FROM products.products WHERE slug = 'old-product'")).rows[0]?.sku, 'cot-luc-004');
  });

  it('validates required Latin codes and does not accept a manual SKU at creation', async () => {
    for (const fields of [{type: ''}, {subtypeCode: ''}, {type: 'ab'}, {subtypeCode: 'a-1-b'}, {type: 'русский'}, {sku: 'MANUAL-001'}]) {
      assert.equal((await save('POST', '', fields)).status, 400);
    }
  });

  it('prevents manual SKU updates from duplicating another product', async () => {
    const rows = await pg.query<{id: string}>("SELECT id FROM products.products WHERE sku = 'COT-LUC-001'");
    const response = await save('PATCH', rows.rows[0]!.id, {sku: 'cot-luc-004'});
    assert.equal(response.status, 409);
    assert.equal((await pg.query('SELECT sku FROM products.products WHERE id = $1', [rows.rows[0]!.id])).rows[0]?.sku, 'COT-LUC-001');
  });

  it('returns a clear conflict when all three-digit numbers are in use', async () => {
    await pg.exec(`INSERT INTO products.products (name, sku) SELECT 'Занятый', 'PHL-BRK-' || lpad(n::text, 3, '0') FROM generate_series(1, 999) AS n`);
    const response = await save('POST', '', {type: 'p-h-l', subtypeCode: 'brko'});
    assert.equal(response.status, 409);
    assert.match((await response.json() as {message: string}).message, /001–999/);
  });

  it('allocates distinct identifiers for parallel requests', async () => {
    const responses = await Promise.all(Array.from({length: 6}, () => save('POST', '', {name: 'Роза', type: 'rose', subtypeCode: 'red'})));
    assert.deepEqual(responses.map(response => response.status), [201, 201, 201, 201, 201, 201]);
    const products = await Promise.all(responses.map(response => response.json() as Promise<{data: {sku: string; slug: string}}>));
    assert.equal(new Set(products.map(p => p.data.sku)).size, 6);
    assert.equal(new Set(products.map(p => p.data.slug)).size, 6);
  });
});
