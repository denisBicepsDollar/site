import {after, before, describe, it} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import type {Server} from "node:http";
import {PGlite} from "@electric-sql/pglite";
import {drizzle} from "drizzle-orm/pglite";
import jwt from "jsonwebtoken";

process.env.CONNECTION_STRING ??= "postgres://test:test@127.0.0.1:5432/test";
process.env.SECRET_KEY = "contacts-integration-secret";
process.env.LOG_LEVEL = "silent";
const {relations} = await import("@drizzle/relations");
const {default: db} = await import("@/db/index");
const {createApp} = await import("@/app");
const schemaSql = await readFile(new URL("../../../../infra/db-init/backup.sql", import.meta.url), "utf8");

describe("Contact messages over HTTP and PostgreSQL", () => {
  let pg: PGlite;
  let server: Server;
  let base: string;
  let cookie: string;
  const original = {insert: db.insert, select: db.select};
  before(async () => {
    pg = new PGlite();
    await pg.exec(schemaSql);
    const testDb = drizzle({client: pg, relations});
    (db as any).select = testDb.select.bind(testDb);
    (db as any).insert = testDb.insert.bind(testDb);
    await new Promise<void>(resolve => {server = createApp().listen(0, "127.0.0.1", resolve);});
    const address = server.address();
    assert.ok(address && typeof address === "object");
    base = `http://127.0.0.1:${address.port}`;
    cookie = `token=${jwt.sign({id: "admin"}, process.env.SECRET_KEY!)}`;
  });
  after(async () => {
    (db as any).select = original.select;
    (db as any).insert = original.insert;
    if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (pg) await pg.close();
  });
  const post = (body: unknown) => fetch(`${base}/api/v1/contacts`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});

  it("stores valid public messages and lists them newest first for administrators only", async () => {
    assert.equal((await fetch(`${base}/api/v1/admin/messages`)).status, 401);
    assert.equal((await fetch(`${base}/api/v1/admin/messages`, {headers: {cookie: 'token=invalid'}})).status, 401);
    const first = await post({name: " Елена ", email: " elena@example.com ", message: " Есть ли монстера? "});
    assert.equal(first.status, 201);
    const {data: firstData} = await first.json() as {data: {id: number, createdAt: string}};
    assert.ok(firstData.id > 0);
    assert.ok(firstData.createdAt);
    const second = await post({phone: "+7 (919) 000-00-00", message: "Вопрос по доставке"});
    assert.equal(second.status, 201);
    const {data: secondData} = await second.json() as {data: {id: number}};
    const response = await fetch(`${base}/api/v1/admin/messages`, {headers: {cookie}});
    assert.equal(response.status, 200);
    const {data} = await response.json() as {data: any[]};
    assert.deepEqual(data.map(row => row.id), [secondData.id, firstData.id]);
    assert.deepEqual({...data[1], createdAt: undefined}, {id: firstData.id, name: "Елена", email: "elena@example.com", phone: null, message: "Есть ли монстера?", createdAt: undefined});
    assert.equal(data[0].phone, "+7 (919) 000-00-00");
  });

  it("rejects invalid and oversized data instead of storing truncated messages", async () => {
    for (const body of [{message: ""}, {message: "Вопрос", email: "bad"}, {message: "x".repeat(5001), email: "a@b.ru"}, {message: "Вопрос", phone: "1".repeat(41)}]) {
      assert.equal((await post(body)).status, 400);
    }
    assert.equal((await pg.query('SELECT count(*)::int AS n FROM messages.messages')).rows[0]?.n, 2);
  });
});

describe("Legacy messages migration", () => {
  it("renames the previous contacts table before creating the new table", async () => {
    const pg = new PGlite();
    try {
      await pg.exec(`CREATE SCHEMA messages;
        CREATE TABLE messages.contacts (id serial PRIMARY KEY, name text, email text, phone text, message text NOT NULL, created_at timestamptz DEFAULT now());
        INSERT INTO messages.contacts (message, email) VALUES ('Старое обращение', 'a@b.ru');`);
      await pg.exec(schemaSql);
      const result = await pg.query('SELECT message FROM messages.messages');
      assert.deepEqual(result.rows, [{message: 'Старое обращение'}]);
      await pg.exec(schemaSql);
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM messages.messages')).rows[0]?.n, 1);
    } finally { await pg.close(); }
  });
});
