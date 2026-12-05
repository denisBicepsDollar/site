import {afterEach, describe, it} from "node:test";
import assert from "node:assert/strict";

// The DB module creates its pool at import time; unit tests only need a valid URL.
process.env.CONNECTION_STRING ??= "postgres://test:test@127.0.0.1:5432/test";
process.env.SECRET_KEY ??= "unit-test-secret";

const deliveryService = await import("@/services/store/deliveryService");

const originalFetch = globalThis.fetch;

function mockPochtaApi(options?: {
  tariffPrices?: Record<string, number>;
  failObjects?: string[];
}) {
  const tariffPrices = options?.tariffPrices ?? {
    "4030": 32000,
    "47030": 49000,
    "7030": 65000,
  };
  const failObjects = new Set(options?.failObjects ?? []);

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const object = url.searchParams.get("object") ?? "";
    const isDelivery = url.pathname.startsWith("/delivery/");

    if (failObjects.has(object)) {
      return new Response("upstream error", {status: 502});
    }

    if (isDelivery) {
      return Response.json({
        delivery: {min: 2, max: 5, deadline: "20261220"},
      });
    }

    return Response.json({
      ground: {valnds: tariffPrices[object] ?? 0},
    });
  }) as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Delivery service (Почта России)", () => {
  it("rejects empty or malformed postal index", async () => {
    const empty = await deliveryService.calculatePochtaDelivery({toIndex: ""});
    assert.equal(empty.ok, false);
    if (empty.ok === false) assert.equal(empty.status, 400);

    const malformed = await deliveryService.calculatePochtaDelivery({
      toIndex: "12-34",
    });
    assert.equal(malformed.ok, false);
    if (malformed.ok === false) assert.equal(malformed.status, 400);
  });

  it("calculates tariffs in rubles and sorts them by price", async () => {
    mockPochtaApi();
    const result = await deliveryService.calculatePochtaDelivery({
      toIndex: "101000",
      weight: 1200,
      declaredValue: 1500,
    });

    assert.equal(result.ok, true);
    if (result.ok === false) return;

    assert.equal(result.data.company, "russian_post");
    assert.equal(result.data.toIndex, "101000");
    assert.equal(result.data.weight, 1200);
    assert.deepEqual(
      result.data.tariffs.map((tariff) => tariff.object),
      ["4030", "47030", "7030"],
    );
    assert.deepEqual(
      result.data.tariffs.map((tariff) => tariff.price),
      [320, 490, 650],
    );
    assert.deepEqual(result.data.delivery, {
      min: 2,
      max: 5,
      deadline: "20261220",
    });
  });

  it("keeps working when the delivery-time endpoint fails", async () => {
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = new URL(String(input instanceof Request ? input.url : input));
      if (url.pathname.startsWith("/delivery/")) {
        return new Response("nope", {status: 500});
      }
      return Response.json({ground: {valnds: 30000}});
    }) as typeof fetch;

    const result = await deliveryService.calculatePochtaDelivery({
      toIndex: "101000",
      weight: 1000,
      declaredValue: 100,
    });

    assert.equal(result.ok, true);
    if (result.ok === false) return;
    assert.equal(result.data.tariffs.length, 3);
    assert.equal(result.data.delivery, null);
  });

  it("skips tariffs the upstream fails to price and reports 502 when nothing is left", async () => {
    mockPochtaApi({failObjects: ["7030"]});
    const partial = await deliveryService.calculatePochtaDelivery({
      toIndex: "101000",
      weight: 1000,
      declaredValue: 100,
    });
    assert.equal(partial.ok, true);
    if (partial.ok === true) {
      assert.equal(partial.data.tariffs.length, 2);
      assert.ok(!partial.data.tariffs.some((item) => item.object === "7030"));
    }

    mockPochtaApi({failObjects: ["4030", "47030", "7030"]});
    const failed = await deliveryService.calculatePochtaDelivery({
      toIndex: "101000",
      weight: 1000,
      declaredValue: 100,
    });
    assert.equal(failed.ok, false);
    if (failed.ok === false) assert.equal(failed.status, 502);
  });

  it("normalizes delivery terms and weight estimation", () => {
    assert.deepEqual(
      deliveryService.extractPochtaDeliveryInfo({
        delivery: {min: 3, max: 3, deadline: null},
      }),
      {min: 3, max: 3, deadline: null},
    );

    assert.deepEqual(
      deliveryService.extractPochtaDeliveryInfo({
        items: [
          {delivery: {min: 4, max: 6}},
          {delivery: {deadline: "20261210"}},
        ],
      }),
      {min: 4, max: 6, deadline: "20261210"},
    );

    assert.equal(deliveryService.normalizePostalIndex("101000"), "101000");
    assert.equal(deliveryService.normalizePostalIndex("10100"), null);
    assert.equal(deliveryService.normalizePostalIndex("abc"), null);

    // Минимальный вес посылки — 1000 г, вес не уходит в бесконечность.
    assert.equal(deliveryService.estimateParcelWeight([]), 1000);
    assert.equal(
      deliveryService.estimateParcelWeight([{volume: "D12", quantity: 1}]),
      1000,
    );
    assert.equal(
      deliveryService.estimateParcelWeight([{volume: "D25", quantity: 2}]),
      2300,
    );
  });
});
