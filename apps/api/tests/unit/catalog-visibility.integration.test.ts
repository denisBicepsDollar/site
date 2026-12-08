import {after, before, describe, it} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import type {Server} from "node:http";
import {PGlite} from "@electric-sql/pglite";
import {drizzle} from "drizzle-orm/pglite";
import jwt from "jsonwebtoken";

process.env.CONNECTION_STRING ??= "postgres://test:test@127.0.0.1:5432/test";
process.env.SECRET_KEY = "visibility-integration-secret";
process.env.LOG_LEVEL = "silent";
const {relations} = await import("@drizzle/relations");
const {default: db} = await import("@/db/index");
const {createApp} = await import("@/app");

const products = [
  {id: "11111111-1111-4111-8111-111111111111", vid: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1", slug: "active-plant", status: "active", category: "indoor", sub: "foliage", type: "monstera", size: "D7", price: 100},
  {id: "22222222-2222-4222-8222-222222222222", vid: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", slug: "active-garden", status: "active", category: "outdoor", sub: "flowers", type: "rose", size: "P9", price: 500},
  {id: "33333333-3333-4333-8333-333333333333", vid: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3", slug: "draft-plant", status: "draft", category: "draft-category", sub: "draft-sub", type: "draft-type", size: "DRAFT", price: 1},
  {id: "44444444-4444-4444-8444-444444444444", vid: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4", slug: "archived-plant", status: "archived", category: "archive-category", sub: "archive-sub", type: "archive-type", size: "ARCHIVE", price: 9999},
  {id: "55555555-5555-4555-8555-555555555555", vid: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5", slug: "null-status", status: null, category: "null-category", sub: "null-sub", type: "null-type", size: "NULL", price: 99999},
];

describe("Catalog visibility over HTTP with PostgreSQL", () => {
  const original = {select: db.select, findMany: db.query.productsInProducts.findMany, findFirst: db.query.productsInProducts.findFirst};
  let postgres: PGlite;
  let server: Server;
  let base: string;

  before(async () => {
    postgres = new PGlite();
    await postgres.exec(await readFile(new URL("../../../../infra/db-init/backup.sql", import.meta.url), "utf8"));
    for (const p of products) {
      await postgres.query('INSERT INTO products.products (id, name, slug, status, category, subcategory, type, price) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)', [p.id, p.slug, p.slug, p.status, p.category, p.sub, p.type, p.price]);
      await postgres.query('INSERT INTO products.product_variants (id, product_id, name, price, stock) VALUES ($1, $2, $3, $4, $5)', [p.vid, p.id, p.size, p.price, 3]);
    }
    const testDb = drizzle({client: postgres, relations});
    (db as any).select = testDb.select.bind(testDb);
    (db.query.productsInProducts as any).findMany = testDb.query.productsInProducts.findMany.bind(testDb.query.productsInProducts);
    (db.query.productsInProducts as any).findFirst = testDb.query.productsInProducts.findFirst.bind(testDb.query.productsInProducts);
    await new Promise<void>(resolve => {server = createApp().listen(0, '127.0.0.1', resolve);});
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    base = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    (db as any).select = original.select;
    (db.query.productsInProducts as any).findMany = original.findMany;
    (db.query.productsInProducts as any).findFirst = original.findFirst;
    if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (postgres) await postgres.close();
  });

  it("lists only active products and excludes hidden products from counts, sizes and prices", async () => {
    const response = await fetch(`${base}/api/v1/products`);
    assert.equal(response.status, 200);
    const body = await response.json() as any;
    assert.deepEqual(body.data.map((item: any) => item.slug).sort(), ["active-garden", "active-plant"]);
    assert.equal(body.meta.counts.total, 2);
    assert.deepEqual(Object.keys(body.meta.counts.categories).sort(), ["indoor", "outdoor"]);
    assert.deepEqual(body.meta.sizes.map((item: any) => item.size).sort(), ["D7", "P9"]);
    assert.deepEqual(body.meta.prices, {minPrice: 100, maxPrice: 500});

    const filtered = await (await fetch(`${base}/api/v1/products?category=draft-category`)).json() as any;
    assert.deepEqual(filtered.data, []);
    const hiddenSize = await (await fetch(`${base}/api/v1/products?size=DRAFT`)).json() as any;
    assert.deepEqual(hiddenSize.data, []);
    assert.equal(hiddenSize.meta.counts.total, 0);
    const page2 = await (await fetch(`${base}/api/v1/products?page=2`)).json() as any;
    assert.deepEqual(page2.data, []);
  });

  it("returns 404 for inactive details by slug and UUID and omits their cart variants", async () => {
    for (const p of products.slice(2)) {
      for (const key of [p.slug, p.id]) {
        assert.equal((await fetch(`${base}/api/v1/products/${key}`)).status, 404, `${p.slug} via ${key}`);
      }
    }
    assert.equal((await fetch(`${base}/api/v1/products/active-plant`)).status, 200);
    const params = new URLSearchParams();
    products.forEach(p => params.append("variantId", p.vid));
    const variants = await (await fetch(`${base}/api/v1/products/variants/by-ids?${params}`)).json() as any[];
    assert.deepEqual(variants.map(v => v.variantId).sort(), products.slice(0, 2).map(p => p.vid).sort());
  });

  it("keeps all statuses accessible to authenticated admins", async () => {
    const token = jwt.sign({id: "admin"}, process.env.SECRET_KEY!);
    const response = await fetch(`${base}/api/v1/admin/products?pageSize=20`, {headers: {cookie: `token=${token}`}});
    assert.equal(response.status, 200);
    const body = await response.json() as any;
    assert.equal(body.data.length, 5);
    assert.ok(body.data.some((p: any) => p.status === "draft"));
    assert.ok(body.data.some((p: any) => p.status === "archived"));
  });

  it("immediately reflects a status change in public list and details", async () => {
    await postgres.query('UPDATE products.products SET status = $1 WHERE id = $2', ['archived', products[0]!.id]);
    const body = await (await fetch(`${base}/api/v1/products`)).json() as any;
    assert.deepEqual(body.data.map((p: any) => p.slug), ['active-garden']);
    assert.equal(body.meta.counts.total, 1);
    assert.equal((await fetch(`${base}/api/v1/products/active-plant`)).status, 404);
    await postgres.query('UPDATE products.products SET status = $1 WHERE id = $2', ['active', products[2]!.id]);
    const afterPublish = await (await fetch(`${base}/api/v1/products?category=draft-category`)).json() as any;
    assert.deepEqual(afterPublish.data.map((p: any) => p.slug), ['draft-plant']);
    assert.equal((await fetch(`${base}/api/v1/products/draft-plant`)).status, 200);
  });

  it("paginates and searches the active products before applying the limit", async () => {
    for (let i = 0; i < 14; i++) {
      await postgres.query('INSERT INTO products.products (id, name, slug, status, category, subcategory, priority) VALUES ($1, $2, $3, $4, $5, $6, $7)', [randomUUID(), `Visible ${i}`, `bulk-active-${i}`, 'active', 'indoor', 'foliage', 0]);
      await postgres.query('INSERT INTO products.products (id, name, slug, status, category, subcategory, priority) VALUES ($1, $2, $3, $4, $5, $6, $7)', [randomUUID(), `Hidden ${i}`, `bulk-draft-${i}`, 'draft', 'indoor', 'foliage', 1000]);
    }
    const first = await (await fetch(`${base}/api/v1/products`)).json() as any;
    const second = await (await fetch(`${base}/api/v1/products?page=2`)).json() as any;
    assert.equal(first.meta.counts.total, 16);
    assert.equal(first.data.length, 12);
    assert.equal(first.meta.hasMore, true);
    assert.equal(second.data.length, 4);
    assert.equal(second.meta.hasMore, false);
    const combined = [...first.data, ...second.data];
    assert.equal(new Set(combined.map((p: any) => p.id)).size, 16);
    assert.ok(combined.every((p: any) => p.status === 'active'));
    const hiddenSearch = await (await fetch(`${base}/api/v1/products?q=Hidden`)).json() as any;
    assert.deepEqual(hiddenSearch.data, []);
    assert.equal(hiddenSearch.meta.counts.total, 0);
  });
});
