import {after, before, describe, it} from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";

process.env.CONNECTION_STRING ??= "postgres://test:test@127.0.0.1:5432/test";
process.env.SECRET_KEY ??= "unit-test-secret";

const {default: db} = await import("@/db/index");
const {registerRoutes} = await import("@/routes/routes");
const schema = await import("@drizzle/schema");
const contactController = await import("@/controllers/contactController");

interface InsertedContact {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  message: string;
  createdAt: Date;
}

describe("Contact messages API (messages.messages)", () => {
  let server: http.Server;
  let baseUrl = "";
  let inserted: InsertedContact[] = [];
  let insertedTables: unknown[] = [];
  const originalInsert = db.insert;

  before(async () => {
    const app = express();
    app.use(express.json());
    registerRoutes(app);

    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        assert.ok(addr && typeof addr === "object");
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(() => {
    (db as unknown as {insert: unknown}).insert = originalInsert;
    server.close();
  });

  function stubInsert() {
    inserted = [];
    insertedTables = [];
    (db as unknown as {insert: unknown}).insert = (table: unknown) => {
      insertedTables.push(table);
      return {
        values(values: Omit<InsertedContact, "id" | "createdAt">) {
          const row: InsertedContact = {
            id: inserted.length + 1,
            createdAt: new Date("2026-12-05T10:00:00.000Z"),
            ...values,
          };
          inserted.push(row);
          return {
            returning() {
              return Promise.resolve([{id: row.id, createdAt: row.createdAt}]);
            },
          };
        },
      };
    };
  }

  it("writes a valid contact message to messages.messages", async () => {
    stubInsert();

    const res = await fetch(`${baseUrl}/api/v1/contacts`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        name: "Елена",
        email: "elena@example.com",
        phone: "+7 (919) 000-00-00",
        message: "Есть ли в наличии монстера?",
      }),
    });

    assert.equal(res.status, 201);
    const body = await res.json() as {status: string; data: {id: number}};
    assert.equal(body.status, "ok");
    assert.equal(body.data.id, 1);

    assert.equal(insertedTables.length, 1);
    assert.equal(insertedTables[0], schema.messagesInMessages);
    assert.equal(inserted.length, 1);
    assert.deepEqual(inserted[0], {
      id: 1,
      name: "Елена",
      email: "elena@example.com",
      phone: "+7 (919) 000-00-00",
      message: "Есть ли в наличии монстера?",
      createdAt: new Date("2026-12-05T10:00:00.000Z"),
    });
  });

  it("rejects messages without text or without a contact channel", async () => {
    stubInsert();

    const emptyMessage = await fetch(`${baseUrl}/api/v1/contacts`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({name: "Иван", email: "ivan@example.com", message: "   "}),
    });
    assert.equal(emptyMessage.status, 400);
    const emptyBody = await emptyMessage.json() as {code: string; fields: Record<string, string>};
    assert.equal(emptyBody.code, "VALIDATION_ERROR");
    assert.ok(emptyBody.fields.message);

    const noContact = await fetch(`${baseUrl}/api/v1/contacts`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({message: "Хочу заказать растение"}),
    });
    assert.equal(noContact.status, 400);
    const noContactBody = await noContact.json() as {fields: Record<string, string>};
    assert.ok(noContactBody.fields.contact);

    assert.equal(inserted.length, 0);
  });

  it("rejects invalid email and too short phone", async () => {
    stubInsert();

    const res = await fetch(`${baseUrl}/api/v1/contacts`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        email: "not-an-email",
        phone: "123",
        message: "Вопрос по доставке",
      }),
    });

    assert.equal(res.status, 400);
    const body = await res.json() as {fields: Record<string, string>};
    assert.ok(body.fields.email);
    assert.ok(body.fields.phone);
    assert.equal(inserted.length, 0);
  });

  it("validates payload with a reusable pure validator", () => {
    const invalid = contactController.validateContactMessage({
      message: "ok",
      email: "bad",
    });
    assert.equal(invalid.ok, false);

    const valid = contactController.validateContactMessage({
      message: "  Нужна помощь с выбором растения  ",
      phone: "+7 919 292 63 24",
    });
    assert.equal(valid.ok, true);
    if (valid.ok === true) {
      assert.equal(valid.values.message, "Нужна помощь с выбором растения");
      assert.equal(valid.values.name, null);
      assert.equal(valid.values.email, null);
      assert.equal(valid.values.phone, "+7 919 292 63 24");
    }
  });
});
