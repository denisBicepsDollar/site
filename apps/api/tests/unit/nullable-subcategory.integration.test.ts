import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import type {Server} from 'node:http';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import jwt from 'jsonwebtoken';

process.env.CONNECTION_STRING ??= 'postgres://test:test@127.0.0.1:5432/test';
process.env.SECRET_KEY = 'subcategory-integration-secret';
process.env.LOG_LEVEL = 'silent';
const {relations} = await import('@drizzle/relations');
const {default: db} = await import('@/db/index');
const {createApp} = await import('@/app');

describe('Nullable product subcategories', () => {
  let pg: PGlite;
  let server: Server;
  let base: string;
  let cookie: string;
  const original = {select: db.select, transaction: db.transaction, findFirst: db.query.productsInProducts.findFirst, findMany: db.query.productsInProducts.findMany};
  before(async () => {
    pg = new PGlite();
    await pg.exec(await readFile(new URL('../../../../infra/db-init/backup.sql', import.meta.url), 'utf8'));
    // Emulate an older database, including a legacy subtype, then apply both migrations twice.
    await pg.exec(`ALTER TABLE products.products DROP COLUMN subtype_code;
      INSERT INTO products.products (name, category, subtype, status, price) VALUES ('Старый товар', 'indoor', 'Старый подтип', 'archived', 100);
      UPDATE products.products SET subcategory = 'foliage';
      ALTER TABLE products.products ALTER COLUMN subcategory SET NOT NULL`);
    const migration = await readFile(new URL('../../drizzle/20261208000000_nullable_subcategory/migration.sql', import.meta.url), 'utf8');
    await pg.exec(migration);
    await pg.exec(migration);
    const subtypeMigration = await readFile(new URL('../../drizzle/20261210000000_subtype_code/migration.sql', import.meta.url), 'utf8');
    await pg.exec(subtypeMigration);
    await pg.exec(subtypeMigration);
    const testDb = drizzle({client: pg, relations});
    (db as any).select = testDb.select.bind(testDb);
    (db as any).transaction = testDb.transaction.bind(testDb);
    (db.query.productsInProducts as any).findFirst = testDb.query.productsInProducts.findFirst.bind(testDb.query.productsInProducts);
    (db.query.productsInProducts as any).findMany = testDb.query.productsInProducts.findMany.bind(testDb.query.productsInProducts);
    await new Promise<void>(resolve => {server = createApp().listen(0, '127.0.0.1', resolve);});
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    base = `http://127.0.0.1:${address.port}`;
    cookie = `token=${jwt.sign({id: 'admin'}, process.env.SECRET_KEY!)}`;
  });
  after(async () => {
    (db as any).select = original.select;
    (db as any).transaction = original.transaction;
    (db.query.productsInProducts as any).findFirst = original.findFirst;
    (db.query.productsInProducts as any).findMany = original.findMany;
    if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (pg) await pg.close();
  });
  const save = (method: 'POST' | 'PATCH', id: string, payload: Record<string, unknown>) => fetch(`${base}/api/v1/admin/products${id ? `/${id}` : ''}`, {method, headers: {'Content-Type': 'application/json', cookie}, body: JSON.stringify({name: 'Растение', category: 'indoor', status: 'active', price: 100, variants: [], ...(method === 'POST' ? {type: 'plant', subtypeCode: 'leaf'} : {}), ...payload})});

  it('creates both categories with null when subcategory is null, empty, or omitted', async () => {
    for (const values of [{category: 'outdoor', subcategory: null}, {category: 'outdoor', subcategory: ''}, {category: 'indoor', subcategory: null}, {category: 'indoor'}]) {
      const response = await save('POST', '', values);
      assert.equal(response.status, 201);
      const {data} = await response.json() as {data: {id: string; subcategory: string | null}};
      assert.equal(data.subcategory, null);
      assert.equal((await pg.query('SELECT subcategory FROM products.products WHERE id = $1', [data.id])).rows[0]?.subcategory, null);
    }
    const publicList = await (await fetch(`${base}/api/v1/products`)).json() as {data: Array<{subcategory: string | null}>};
    assert.equal(publicList.data.length, 4);
    assert.ok(publicList.data.every(p => p.subcategory === null));
  });

  it('saves exact indoor codes, preserves omitted values, and clears explicit null/empty values', async () => {
    for (const subcategory of ['foliage', 'flowering']) {
      const response = await save('POST', '', {subcategory});
      assert.equal(response.status, 201);
      const {data} = await response.json() as {data: {id: string; subcategory: string | null}};
      assert.equal(data.subcategory, subcategory);
      const unchanged = await (await save('PATCH', data.id, {})).json() as {data: {subcategory: string | null}};
      assert.equal(unchanged.data.subcategory, subcategory);
      const cleared = await (await save('PATCH', data.id, {subcategory: subcategory === 'foliage' ? null : ' '})).json() as {data: {subcategory: string | null}};
      assert.equal(cleared.data.subcategory, null);
      assert.equal((await pg.query('SELECT subcategory FROM products.products WHERE id = $1', [data.id])).rows[0]?.subcategory, null);
    }
    assert.equal((await save('POST', '', {subcategory: 42})).status, 400);
  });

  it('returns existing Latin product types to authenticated admins, including draft products', async () => {
    const draft = await save('POST', '', {name: 'Черновик', status: 'draft', type: 'rare-plant'});
    assert.equal(draft.status, 201);
    const active = await save('POST', '', {name: 'Активный', type: 'monstera'});
    assert.equal(active.status, 201);
    assert.equal((await fetch(`${base}/api/v1/admin/products/type-options`)).status, 401);
    const response = await fetch(`${base}/api/v1/admin/products/type-options`, {headers: {cookie}});
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json() as {data: string[]}).data, ['monstera', 'plant', 'rare-plant']);
  });

  it('preserves legacy subtype and supports saving, reading and clearing the Latin code independently', async () => {
    const legacy = (await pg.query("SELECT subtype, subtype_code FROM products.products WHERE name = 'Старый товар'")).rows[0];
    assert.deepEqual(legacy, {subtype: 'Старый подтип', subtype_code: null});
    const response = await save('POST', '', {type: 'monstera', catalogTypeLabel: 'Монстеры', subtypeCode: ' LEAF_2 ', subtype: ' Листовая '});
    assert.equal(response.status, 201);
    const created = (await response.json() as {data: {id: string; subtypeCode: string; subtype: string}}).data;
    assert.equal(created.subtypeCode, 'leaf_2');
    assert.equal(created.subtype, 'Листовая');
    const read = await fetch(`${base}/api/v1/admin/products/${created.id}`, {headers: {cookie}});
    assert.equal(read.status, 200);
    assert.equal((await read.json() as {data: {subtypeCode: string}}).data.subtypeCode, 'leaf_2');
    const unchanged = (await (await save('PATCH', created.id, {})).json() as {data: {subtypeCode: string; subtype: string}}).data;
    assert.equal(unchanged.subtypeCode, 'leaf_2');
    assert.equal(unchanged.subtype, 'Листовая');
    const cleared = (await (await save('PATCH', created.id, {subtypeCode: '', subtype: 'Крупнолистная'})).json() as {data: {subtypeCode: string | null; subtype: string}}).data;
    assert.equal(cleared.subtypeCode, null);
    assert.equal(cleared.subtype, 'Крупнолистная');
    const updated = (await (await save('PATCH', created.id, {subtypeCode: 'new-code'})).json() as {data: {subtypeCode: string; subtype: string}}).data;
    assert.equal(updated.subtypeCode, 'new-code');
    assert.equal(updated.subtype, 'Крупнолистная');
    const nullCode = (await (await save('PATCH', created.id, {subtypeCode: null})).json() as {data: {subtypeCode: string | null}}).data;
    assert.equal(nullCode.subtypeCode, null);
    for (const subtypeCode of ['кириллица', '123', 'space code', 'a/b', 12]) {
      assert.equal((await save('POST', '', {subtypeCode})).status, 400);
    }
  });

  it('filters public catalog by type across categories, ignoring case and excluding drafts', async () => {
    const active = await save('POST', '', {name: 'Садовая монстера', category: 'outdoor', type: 'monstera'});
    const draft = await save('POST', '', {name: 'Скрытая монстера', status: 'draft', type: 'monstera'});
    const other = await save('POST', '', {name: 'Фикус', type: 'ficus'});
    assert.equal(active.status, 201); assert.equal(draft.status, 201); assert.equal(other.status, 201);
    const response = await fetch(`${base}/api/v1/products?type=MONSTERA`);
    assert.equal(response.status, 200);
    const result = await response.json() as {data: Array<{name: string; type: string; category: string}>};
    assert.ok(result.data.some(p => p.name === 'Активный' && p.category === 'indoor'));
    assert.ok(result.data.some(p => p.name === 'Садовая монстера' && p.category === 'outdoor'));
    assert.ok(result.data.every(p => p.type.toLowerCase() === 'monstera' && p.name !== 'Скрытая монстера'));
  });

  it('publishes Russian labels for the exact preset codes', async () => {
    const labels = await (await fetch(`${base}/api/v1/products/labels`)).json() as {subcategories: Record<string, string>};
    assert.equal(labels.subcategories.foliage, 'Декоративно-лиственные');
    assert.equal(labels.subcategories.flowering, 'Цветущие');
  });
});
