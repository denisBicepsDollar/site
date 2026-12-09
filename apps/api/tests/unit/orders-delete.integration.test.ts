import {after, before, describe, it} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import type {Server} from "node:http";
import {PGlite} from "@electric-sql/pglite";
import {drizzle} from "drizzle-orm/pglite";
import jwt from "jsonwebtoken";

process.env.CONNECTION_STRING ??= "postgres://test:test@127.0.0.1:5432/test";
process.env.SECRET_KEY = "order-delete-test-secret";
process.env.LOG_LEVEL = "silent";
const {relations} = await import("@drizzle/relations");
const {default: db} = await import("@/db/index");
const {createApp} = await import("@/app");
const PRODUCT = "11111111-1111-4111-8111-111111111111";
const VARIANT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("Admin order deletion with PostgreSQL", () => {
  let pg: PGlite;
  let server: Server;
  let base: string;
  let cookie: string;
  const original = {select: db.select, transaction: db.transaction};
  before(async () => {
    pg = new PGlite();
    await pg.exec(await readFile(new URL("../../../../infra/db-init/backup.sql", import.meta.url), "utf8"));
    await pg.query('INSERT INTO products.products (id, name, subcategory, "salesCount") VALUES ($1, $2, $3, $4)', [PRODUCT, "Монстера", "foliage", 20]);
    await pg.query('INSERT INTO products.product_variants (id, product_id, stock, price) VALUES ($1, $2, $3, $4)', [VARIANT, PRODUCT, 5, 100]);
    for (const [id, status] of [[1, "new"], [2, "cancelled"], [3, "completed"], [4, "processing"], [5, "unknown"], [6, "shipped"], [7, "new"]] as const) {
      await pg.query('INSERT INTO orders.orders (id, customer_name, email, phone, delivery_method, total_price, status) VALUES ($1, $2, $3, $4, $5, $6, $7)', [id, "Иван", "a@b.ru", "123", "pickup", 200, status]);
      await pg.query('INSERT INTO orders.order_items (order_id, product_id, variant_id, name, price, quantity) VALUES ($1, $2, $3, $4, $5, $6)', [id, PRODUCT, VARIANT, "Монстера", 100, 2]);
    }
    // Legacy IDs and variants that have already been removed must not prevent deletion.
    await pg.query('INSERT INTO orders.order_items (order_id, product_id, variant_id, name, price, quantity) VALUES (4, $1, $2, $3, 50, 1)', ["legacy", "123", "Старый товар"]);
    const testDb = drizzle({client: pg, relations});
    (db as any).select = testDb.select.bind(testDb);
    (db as any).transaction = testDb.transaction.bind(testDb);
    await new Promise<void>(resolve => {server = createApp().listen(0, "127.0.0.1", resolve);});
    const address = server.address();
    assert.ok(address && typeof address === "object");
    base = `http://127.0.0.1:${address.port}`;
    cookie = `token=${jwt.sign({id: "admin"}, process.env.SECRET_KEY!)}`;
  });
  after(async () => {
    (db as any).select = original.select;
    (db as any).transaction = original.transaction;
    if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (pg) await pg.close();
  });
  const remove = (id: string | number, authorized = true) => fetch(`${base}/api/v1/admin/orders/${id}`, {method: "DELETE", headers: authorized ? {cookie} : {}});
  async function inventory() {
    return (await pg.query('SELECT v.stock, p."salesCount" FROM products.product_variants v JOIN products.products p ON p.id = v.product_id WHERE v.id = $1', [VARIANT])).rows[0];
  }
  async function itemCount(id: number) {
    const result = await pg.query('SELECT count(*)::int AS n FROM orders.order_items WHERE order_id = $1', [id]);
    return (result.rows[0] as {n: number}).n;
  }

  it("provides order images and Russian delivery methods, including legacy items", async () => {
    await pg.query('UPDATE products.products SET preview_image = $1 WHERE id = $2', ['/uploads/product.jpg', PRODUCT]);
    await pg.query('UPDATE products.product_variants SET preview_image = $1 WHERE id = $2', ['/uploads/variant.jpg', VARIANT]);
    const methodCases = [
      ['pickup', 'pickup', 'Самовывоз'], ['delivery', 'pickup_post_office', 'В отделение'],
      ['delivery', 'courier', 'Курьером до двери'], ['delivery', 'cdek', 'СДЭК'],
      ['delivery', 'russian_post', 'Почта России'], ['delivery', 'unknown', 'Доставка'],
      ['delivery', 'До пункта выдачи', 'До пункта выдачи'],
    ];
    for (const [method, type, label] of methodCases) {
      await pg.query('UPDATE orders.orders SET delivery_method = $1, delivery_type = $2 WHERE id = 4', [method, type]);
      const response = await fetch(`${base}/api/v1/admin/orders/4`, {headers: {cookie}});
      assert.equal(response.status, 200);
      const order = await response.json() as any;
      assert.equal(order.delivery.method, label);
      assert.equal(order.items.find((item: any) => item.variantId === VARIANT).previewImage, '/uploads/variant.jpg');
      assert.equal(order.items.find((item: any) => item.variantId === '123').previewImage, null);
    }
    await pg.query('UPDATE products.product_variants SET preview_image = NULL WHERE id = $1', [VARIANT]);
    let order = await (await fetch(`${base}/api/v1/admin/orders/4`, {headers: {cookie}})).json() as any;
    assert.equal(order.items.find((item: any) => item.variantId === VARIANT).previewImage, '/uploads/product.jpg');
    const list = await (await fetch(`${base}/api/v1/admin/orders`, {headers: {cookie}})).json() as any;
    assert.equal(list.data.find((item: any) => item.id === 4).items.find((item: any) => item.variantId === VARIANT).previewImage, '/uploads/product.jpg');
    await pg.query('UPDATE products.products SET preview_image = NULL WHERE id = $1', [PRODUCT]);
    order = await (await fetch(`${base}/api/v1/admin/orders/4`, {headers: {cookie}})).json() as any;
    assert.equal(order.items.find((item: any) => item.variantId === VARIANT).previewImage, null);
  });

  it("requires authentication and validates the order id", async () => {
    assert.equal((await remove(1, false)).status, 401);
    assert.equal((await remove("invalid")).status, 400);
    assert.equal((await remove(999)).status, 404);
    const changed = await fetch(`${base}/api/v1/admin/orders/1?expectedStatus=completed`, {method: "DELETE", headers: {cookie}});
    assert.equal(changed.status, 409);
    assert.equal((await changed.json() as {code: string}).code, "ORDER_STATUS_CHANGED");
    assert.equal(await itemCount(1), 1);
    assert.deepEqual(await inventory(), {stock: 5, salesCount: 20});
  });

  it("deletes a pending order and items and restores stock and sales only once", async () => {
    const response = await remove(1);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {status: "ok", id: 1});
    assert.equal(await itemCount(1), 0);
    assert.deepEqual(await inventory(), {stock: 7, salesCount: 18});
    assert.equal((await remove(1)).status, 404);
    assert.deepEqual(await inventory(), {stock: 7, salesCount: 18});
  });

  it("deletes cancelled and completed orders without changing stock or sales", async () => {
    for (const id of [2, 3]) {
      assert.equal((await remove(id)).status, 200);
      assert.equal(await itemCount(id), 0);
      assert.deepEqual(await inventory(), {stock: 7, salesCount: 18});
    }
  });

  it("restores existing variants while tolerating old or missing IDs", async () => {
    assert.equal((await remove(4)).status, 200);
    assert.equal(await itemCount(4), 0);
    assert.deepEqual(await inventory(), {stock: 9, salesCount: 16});
  });

  it("refuses unknown statuses without altering the order or stock", async () => {
    assert.equal((await remove(5)).status, 409);
    assert.equal(await itemCount(5), 1);
    assert.deepEqual(await inventory(), {stock: 9, salesCount: 16});
  });

  it("does not restore inventory again after a status cancellation", async () => {
    const cancelled = await fetch(`${base}/api/v1/admin/orders/6/status`, {method: "PATCH", headers: {cookie, "Content-Type": "application/json"}, body: JSON.stringify({status: "cancelled"})});
    assert.equal(cancelled.status, 200);
    assert.deepEqual(await inventory(), {stock: 11, salesCount: 14});
    assert.equal((await remove(6)).status, 200);
    assert.deepEqual(await inventory(), {stock: 11, salesCount: 14});
  });

  it("rolls back items and stock if deleting an order fails", async () => {
    await pg.exec(`CREATE FUNCTION orders.prevent_delete_test() RETURNS trigger AS $$
      BEGIN IF OLD.id = 7 THEN RAISE EXCEPTION 'delete failed'; END IF; RETURN OLD; END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER block_order_delete BEFORE DELETE ON orders.orders
      FOR EACH ROW EXECUTE FUNCTION orders.prevent_delete_test();`);
    assert.equal((await remove(7)).status, 500);
    assert.equal(await itemCount(7), 1);
    assert.deepEqual(await inventory(), {stock: 11, salesCount: 14});
    assert.equal((await pg.query('SELECT count(*)::int AS n FROM orders.orders WHERE id = 7')).rows[0]?.n, 1);
  });
});
