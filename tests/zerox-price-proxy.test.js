"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createZeroXPriceHandler } = require("../server/zerox-price-proxy.js");
const engine = require("../src/swap-engine.js");

const A = "0x0000000000000000000000000000000000000001";
const B = "0x0000000000000000000000000000000000000002";

function request(query, method = "GET", headers = {}) {
  const url = new URL("https://example.test/api/swap/price");
  url.search = new URLSearchParams(query).toString();
  return new Request(url, { method, headers });
}

function validQuote() {
  return {
    sellAmount: "1000",
    buyAmount: "2000",
    estimatedPriceImpact: 0.001,
    issues: { simulationIncomplete: false, invalidSourcesPassed: [] },
    route: { fills: [{ from: A, to: B, source: "Uniswap_V3" }] },
    transaction: { to: A, data: "0xdeadbeef" },
  };
}

test("the 0x proxy keeps the secret server-side and returns only a validated indicative route", async () => {
  let upstreamUrl;
  let upstreamHeaders;
  const handler = createZeroXPriceHandler({
    apiKey: undefined,
    getApiKey: () => "server-only-test-key",
    now: () => new Date("2026-12-03T09:00:00.000Z"),
    fetchImpl: async (url, options) => {
      upstreamUrl = new URL(url);
      upstreamHeaders = options.headers;
      return new Response(JSON.stringify(validQuote()), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  const response = await handler(request({
    chainId: "8453",
    sellToken: A,
    buyToken: B,
    sellAmount: "1000",
    slippageBps: "50",
  }));
  const quote = await response.json();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(upstreamUrl.origin, "https://api.0x.org");
  assert.equal(upstreamUrl.pathname, "/swap/allowance-holder/price");
  assert.equal(upstreamUrl.searchParams.get("chainId"), "8453");
  assert.equal(upstreamHeaders["0x-api-key"], "server-only-test-key");
  assert.equal(upstreamHeaders["0x-version"], "v2");
  assert.equal(quote.minBuyAmount, "1990");
  assert.equal(quote.source, "0x Swap API v2");
  assert.equal(quote.quotedAt, "2026-12-03T09:00:00.000Z");
  assert.deepEqual(quote.route.fills, [{ from: A, to: B, source: "Uniswap_V3" }]);
  assert.equal(Object.hasOwn(quote, "transaction"), false);
  assert.equal(JSON.stringify(quote).includes("server-only-test-key"), false);
  assert.doesNotThrow(() => engine.validateQuote(quote, {
    chainId: 8453,
    sellToken: A,
    buyToken: B,
    sellAmount: "1000",
    slippageBps: 50,
    now: Date.parse(quote.quotedAt) + 1000,
  }));
});

test("the 0x proxy fails closed for missing secrets, unsupported chains, invalid input, and upstream errors", async () => {
  let fetchCalls = 0;
  const fetchImpl = async () => {
    fetchCalls += 1;
    return new Response(JSON.stringify(validQuote()), { status: 200 });
  };
  const unconfigured = createZeroXPriceHandler({ getApiKey: () => "", fetchImpl });
  assert.equal((await unconfigured(request({}))).status, 503);
  assert.equal(fetchCalls, 0);

  const handler = createZeroXPriceHandler({
    getApiKey: () => "server-key",
    fetchImpl: async () => new Response("unavailable", { status: 503 }),
  });
  const params = {
    chainId: "1440000",
    sellToken: A,
    buyToken: B,
    sellAmount: "1000",
    slippageBps: "50",
  };
  assert.equal((await handler(request(params))).status, 400);
  assert.equal((await handler(request({ ...params, chainId: "8453", sellAmount: "0" }))).status, 400);
  assert.equal((await handler(request({
    ...params, chainId: "8453", sellToken: "0x1234",
  }))).status, 400);
  assert.equal((await handler(request({
    ...params, chainId: "8453", slippageBps: "501",
  }))).status, 400);
  assert.equal((await handler(request({
    ...params, chainId: "8453",
  }))).status, 502);
  assert.equal((await handler(request({
    ...params, chainId: "8453",
  }, "GET", { Origin: "https://attacker.example" }))).status, 403);
  assert.equal((await handler(request(params, "POST"))).status, 405);
});

test("the 0x proxy rejects malformed, incomplete, or zero-minimum source quotes", async () => {
  const handlerFor = (quote) => createZeroXPriceHandler({
    getApiKey: () => "server-key",
    fetchImpl: async () => new Response(JSON.stringify(quote), { status: 200 }),
  });
  const params = {
    chainId: "10",
    sellToken: A,
    buyToken: B,
    sellAmount: "1000",
    slippageBps: "50",
  };
  assert.equal((await handlerFor({
    ...validQuote(),
    issues: { simulationIncomplete: true, invalidSourcesPassed: [] },
  })(request(params))).status, 502);
  assert.equal((await handlerFor({
    ...validQuote(),
    route: { fills: [{ from: A, to: B, source: "" }] },
  })(request(params))).status, 502);
  assert.equal((await handlerFor({
    ...validQuote(), buyAmount: "1",
  })(request({ ...params, slippageBps: "500" }))).status, 502);
});
