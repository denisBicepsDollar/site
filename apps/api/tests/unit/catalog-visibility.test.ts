import {describe, it} from "node:test";
import assert from "node:assert/strict";

process.env.CONNECTION_STRING ??= "postgres://test:test@127.0.0.1:5432/test";
process.env.SECRET_KEY ??= "unit-test-secret";
process.env.LOG_LEVEL = "silent";

const {drizzle} = await import("drizzle-orm/node-postgres");
const {relations} = await import("@drizzle/relations");
const {default: db} = await import("@/db/index");
const productRepo = await import("@/db/store/productRepo");
const variantRepo = await import("@/db/store/product_variants");
const catalogRepo = await import("@/db/store/productsRepo");

const variantId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const productId = "11111111-1111-4111-8111-111111111111";

describe("Public catalog visibility SQL", () => {
  it("restricts lists, pagination, detail, variants and filter metadata to active products", async () => {
    const original = {
      select: db.select,
      findMany: db.query.productsInProducts.findMany,
      findFirst: db.query.productsInProducts.findFirst,
    };
    const executed: Array<{sql: string; params: unknown[]}> = [];
    const fakeClient = {
      async query(query: any, params?: unknown[]) {
        executed.push({sql: typeof query === "string" ? query : query.text, params: params ?? query.values ?? []});
        return {rows: [], rowCount: 0, fields: []};
      },
    };
    const spyDb = drizzle({client: fakeClient as any, relations});
    (db as any).select = spyDb.select.bind(spyDb);
    (db.query.productsInProducts as any).findMany = spyDb.query.productsInProducts.findMany.bind(spyDb.query.productsInProducts);
    (db.query.productsInProducts as any).findFirst = spyDb.query.productsInProducts.findFirst.bind(spyDb.query.productsInProducts);

    try {
      const cases: Array<[string, () => Promise<unknown>, boolean]> = [
        ["unfiltered list", () => productRepo.list(), true],
        ["filtered and paginated list", () => productRepo.list("indoor", "fooliage", "monstera", ["D7"], 100, 2000, "price", "фикус", 13, 13), true],
        ["slug detail", () => productRepo.getOneProduct("monstera"), true],
        ["UUID detail", () => productRepo.getOneProduct(productId), true],
        ["cart variants", () => productRepo.getVariants([variantId]), false],
        ["sizes", () => variantRepo.sizes("indoor", "fooliage", "monstera", 100, 2000, "фикус"), false],
        ["prices", () => variantRepo.prices("indoor", "fooliage", "monstera", ["D7"], "фикус"), false],
        ["counts", () => catalogRepo.counts(100, 2000, ["D7"], "фикус"), false],
        ["unfiltered counts", () => catalogRepo.counts(), false],
      ];
      for (const [label, run, relational] of cases) {
        executed.length = 0;
        await run();
        assert.equal(executed.length, 1, label);
        const {sql, params} = executed[0]!;
        const activeIndex = params.indexOf("active");
        assert.notEqual(activeIndex, -1, `${label}: missing active parameter`);
        const column = relational ? '"d0"."status"' : '"products"."products"."status"';
        assert.ok(sql.includes(`${column} = $${activeIndex + 1}`), `${label}: status must be constrained on the product table: ${sql}`);
      }
    } finally {
      (db as any).select = original.select;
      (db.query.productsInProducts as any).findMany = original.findMany;
      (db.query.productsInProducts as any).findFirst = original.findFirst;
    }
  });
});
