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

  it("returns a sanitized 500 for database failures on both endpoints", async () => {
    await pg.exec('DROP TABLE messages.messages');
    const postResponse = await post({email: 'private@example.com', message: 'Private message'});
    const getResponse = await fetch(`${base}/api/v1/admin/messages`, {headers: {cookie}});
    for (const response of [postResponse, getResponse]) {
      assert.equal(response.status, 500);
      assert.doesNotMatch(JSON.stringify(await response.json()), /private@example.com|Private message|Failed query/i);
    }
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

const repairSql = await readFile(new URL("../../drizzle/20261209000000_repair_messages/migration.sql", import.meta.url), "utf8");
const brokenSql = await readFile(new URL("../../drizzle/20261205000000_messages_table/migration.sql", import.meta.url), "utf8");
const legacyTable = `CREATE SCHEMA messages;
  CREATE TABLE messages.contacts (id serial PRIMARY KEY, name text, email text, phone text, message text NOT NULL, created_at timestamptz DEFAULT now());`;

describe("Repair message migration", () => {
  it("creates a fresh schema and is repeatable", async () => {
    const pg = new PGlite();
    try {
      await pg.exec(repairSql); await pg.exec(repairSql);
      await pg.exec(`INSERT INTO messages.messages (message) VALUES ('New message')`);
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM messages.messages')).rows[0]?.n, 1);
    } finally { await pg.close(); }
  });
  it("renames a legacy table and preserves its sequence", async () => {
    const pg = new PGlite();
    try {
      await pg.exec(legacyTable);
      await pg.exec(`INSERT INTO messages.contacts (message) VALUES ('Legacy message')`);
      await pg.exec(repairSql); await pg.exec(repairSql);
      const result = await pg.query(`INSERT INTO messages.messages (message) VALUES ('New message') RETURNING id`);
      assert.equal(result.rows[0]?.id, 2);
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM messages.messages')).rows[0]?.n, 2);
    } finally { await pg.close(); }
  });
  it("repairs the previously applied broken migration without losing old rows", async () => {
    const pg = new PGlite();
    try {
      await pg.exec(legacyTable);
      await pg.exec(`INSERT INTO messages.contacts (id, message) VALUES (42, 'Legacy message')`);
      await pg.exec(brokenSql);
      await pg.exec(repairSql); await pg.exec(repairSql);
      assert.deepEqual((await pg.query('SELECT id, message FROM messages.messages')).rows, [{id: 42, message: 'Legacy message'}]);
      assert.deepEqual((await pg.query('SELECT id, message FROM messages.contacts_legacy_migrated')).rows, [{id: 42, message: 'Legacy message'}]);
      assert.equal((await pg.query(`INSERT INTO messages.messages (message) VALUES ('New message') RETURNING id`)).rows[0]?.id, 43);
    } finally { await pg.close(); }
  });
  it("refuses to merge two populated tables and leaves both untouched", async () => {
    const pg = new PGlite();
    try {
      await pg.exec(legacyTable);
      await pg.exec(`INSERT INTO messages.contacts (message) VALUES ('Old message')`);
      await pg.exec(brokenSql);
      await pg.exec(`INSERT INTO messages.messages (message) VALUES ('Different message')`);
      await assert.rejects(pg.exec(repairSql), /both messages.contacts and messages.messages contain data/i);
      assert.equal((await pg.query('SELECT message FROM messages.contacts')).rows[0]?.message, 'Old message');
      assert.equal((await pg.query('SELECT message FROM messages.messages')).rows[0]?.message, 'Different message');
    } finally { await pg.close(); }
  });
  it("preserves a populated current table when the legacy table is empty", async () => {
    const pg = new PGlite();
    try {
      await pg.exec(legacyTable); await pg.exec(brokenSql);
      await pg.exec(`INSERT INTO messages.messages (message) VALUES ('Current message')`);
      await pg.exec(repairSql); await pg.exec(repairSql);
      assert.equal((await pg.query('SELECT message FROM messages.messages')).rows[0]?.message, 'Current message');
    } finally { await pg.close(); }
  });
});

describe("Database error diagnostics", () => {
  it("logs only SQLSTATE and never sends SQL parameters in development errors", async () => {
    const {default: errorHandler} = await import("@/middleware/errorHandler.js");
    const {loggerStorage} = await import("@/middleware/requestContext.js");
    const {DrizzleQueryError} = await import("drizzle-orm/errors");
    const cause = Object.assign(new Error("private database detail"), {code: "42P01"});
    const err = new DrizzleQueryError('INSERT INTO messages.messages VALUES ($1)', ['private-contact'], cause);
    let logged: any;
    const logger = {child() {return this;}, error(data: unknown) {logged = data;}};
    let body: any; let status = 0;
    loggerStorage.run({request_id: 'test', log: logger}, () => errorHandler(err, {path: '/api/v1/contacts'}, {
      status(value: number) {status = value; return this;}, json(value: unknown) {body = value; return this;},
    }, () => {}));
    assert.equal(status, 500);
    assert.equal(logged.sqlState, '42P01');
    assert.doesNotMatch(JSON.stringify({logged, body}), /private-contact|private database detail|INSERT INTO/);
  });
});

describe("Message migration and seed integration", () => {
  it("initializes a fresh database and seeds the current message table twice", async () => {
    const pg = new PGlite();
    try {
      const seed = await readFile(new URL("../../../../infra/db-init/seed.sql", import.meta.url), "utf8");
      await pg.exec(schemaSql); await pg.exec(seed); await pg.exec(seed);
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM messages.messages')).rows[0]?.n, 3);
      assert.equal((await pg.query(`INSERT INTO messages.messages (message) VALUES ('After seed') RETURNING id`)).rows[0]?.id, 4);
    } finally { await pg.close(); }
  });
  it("reads legacy and new messages over HTTP after repairing the broken migration", async () => {
    const pg = new PGlite();
    let server: Server | undefined;
    const original = {insert: db.insert, select: db.select};
    try {
      await pg.exec(legacyTable);
      await pg.exec(`INSERT INTO messages.contacts (id, email, message) VALUES (42, 'old@example.com', 'Legacy message')`);
      await pg.exec(brokenSql); await pg.exec(repairSql);
      const testDb = drizzle({client: pg, relations});
      (db as any).select = testDb.select.bind(testDb);
      (db as any).insert = testDb.insert.bind(testDb);
      server = await new Promise<Server>(resolve => {const s = createApp().listen(0, '127.0.0.1', () => resolve(s));});
      const address = server.address(); assert.ok(address && typeof address === 'object');
      const url = `http://127.0.0.1:${address.port}`;
      const response = await fetch(`${url}/api/v1/contacts`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({email: 'new@example.com', message: 'New message'})});
      assert.equal(response.status, 201);
      const cookie = `token=${jwt.sign({id: 'admin'}, process.env.SECRET_KEY!)}`;
      const list = await fetch(`${url}/api/v1/admin/messages`, {headers: {cookie}});
      assert.equal(list.status, 200);
      const {data} = await list.json() as {data: {id: number, message: string}[]};
      assert.deepEqual(data.map(row => [row.id, row.message]), [[43, 'New message'], [42, 'Legacy message']]);
    } finally {
      (db as any).select = original.select; (db as any).insert = original.insert;
      if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
      await pg.close();
    }
  });
});
