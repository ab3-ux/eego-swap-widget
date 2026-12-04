"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createZeroXPriceHandler,
  fetch: workerFetch,
  SUPPORTED_CHAIN_IDS,
} = require("../server/zerox-price-proxy.js");
const engine = require("../src/swap-engine.js");

const A = "0x0000000000000000000000000000000000000001";
const B = "0x0000000000000000000000000000000000000002";
const SITE_ORIGIN = "https://ab3-ux.github.io";

function request(query, method = "GET", headers = {}) {
  const url = new URL("https://quotes.example.test/api/swap/price");
  url.search = new URLSearchParams(query).toString();
  return new Request(url, {
    method,
    headers: { Origin: SITE_ORIGIN, ...headers },
  });
}

function quoteResponse(overrides = {}) {
  return {
    sellAmount: "1000",
    buyAmount: "2000",
    minBuyAmount: "1990",
    liquidityAvailable: true,
    estimatedPriceImpact: 0.001,
    issues: {
      allowance: { actual: "0", spender: A },
      simulationIncomplete: false,
      invalidSourcesPassed: [],
    },
    allowanceTarget: A,
    route: { fills: [{ from: A, to: B, source: "Uniswap_V3", proportionBps: "10000" }] },
    transaction: { to: A, data: "0xdeadbeef", value: "0" },
    ...overrides,
  };
}

const allowRateLimit = { limit: async () => ({ success: true }) };
const validParams = {
  chainId: "8453",
  sellToken: A,
  buyToken: B,
  sellAmount: "1000",
  slippageBps: "50",
};

function handler(options = {}) {
  return createZeroXPriceHandler({
    getApiKey: () => "server-only-test-key",
    allowedOrigins: [SITE_ORIGIN],
    rateLimiter: allowRateLimit,
    fetchImpl: async () => new Response(JSON.stringify(quoteResponse()), { status: 200 }),
    now: () => new Date("2026-12-03T09:00:00.000Z"),
    ...options,
  });
}

test("the proxy uses the documented indicative endpoint and filters execution data", async () => {
  let upstreamUrl;
  let upstreamHeaders;
  let rateKey;
  const handle = handler({
    rateLimiter: { limit: async ({ key }) => {
      rateKey = key;
      return { success: true };
    } },
    fetchImpl: async (url, options) => {
      upstreamUrl = new URL(url);
      upstreamHeaders = options.headers;
      return new Response(JSON.stringify(quoteResponse()), { status: 200 });
    },
  });
  const response = await handle(request(validParams, "GET", { "CF-Connecting-IP": "192.0.2.4" }));
  const quote = await response.json();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("access-control-allow-origin"), SITE_ORIGIN);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(upstreamUrl.origin, "https://api.0x.org");
  assert.equal(upstreamUrl.pathname, "/swap/allowance-holder/price");
  assert.equal(upstreamUrl.searchParams.get("chainId"), "8453");
  assert.equal(upstreamUrl.searchParams.get("slippagePpm"), "5000");
  assert.equal(upstreamUrl.searchParams.has("slippageBps"), false);
  assert.equal(upstreamHeaders["0x-api-key"], "server-only-test-key");
  assert.equal(upstreamHeaders["0x-version"], "v2");
  assert.equal(rateKey, "192.0.2.4");
  assert.equal(quote.status, "indicative");
  assert.equal(quote.quoteType, "indicative");
  assert.equal(quote.minBuyAmount, "1990");
  assert.equal(quote.source, "0x Swap API v2");
  assert.equal(quote.quotedAt, "2026-12-03T09:00:00.000Z");
  assert.deepEqual(quote.route.fills, [
    { from: A, to: B, source: "Uniswap_V3", proportionBps: "10000" },
  ]);
  for (const field of ["transaction", "allowanceTarget", "issues", "data", "to", "value"]) {
    if (field === "issues") {
      assert.equal(Object.hasOwn(quote.issues, "allowance"), false);
    } else {
      assert.equal(Object.hasOwn(quote, field), false);
    }
  }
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

test("only the five officially supported 0x chains are accepted", async () => {
  assert.deepEqual(SUPPORTED_CHAIN_IDS, [8453, 137, 56, 10, 42161]);
  assert.deepEqual(engine.DEFAULT_QUOTE_CHAIN_IDS, SUPPORTED_CHAIN_IDS);
  for (const chainId of SUPPORTED_CHAIN_IDS) {
    const response = await handler()(
      request({ ...validParams, chainId: String(chainId) })
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).chainId, chainId);
  }
  assert.equal((await handler()(request({ ...validParams, chainId: "1440000" }))).status, 400);
});

test("strictly rejects malformed, duplicated, oversized, or execution-oriented input", async () => {
  let fetchCalls = 0;
  const handle = handler({
    fetchImpl: async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify(quoteResponse()), { status: 200 });
    },
  });
  const invalid = [
    { chainId: "08453" },
    { sellToken: "0x1234" },
    { buyToken: A },
    { sellAmount: "0" },
    { sellAmount: "1.25" },
    { sellAmount: ((1n << 256n).toString()) },
    { slippageBps: "501" },
    { taker: "not-an-address" },
    { recipient: A },
  ];
  for (const change of invalid) {
    assert.equal((await handle(request({ ...validParams, ...change }))).status, 400);
  }
  const duplicate = new URL("https://quotes.example.test/api/swap/price");
  duplicate.search = new URLSearchParams(validParams).toString() + "&chainId=8453";
  assert.equal((await handle(new Request(duplicate, { headers: { Origin: SITE_ORIGIN } }))).status, 400);
  const oversized = new URL("https://quotes.example.test/api/swap/price");
  oversized.search = `x=${"a".repeat(2050)}`;
  assert.equal((await handle(new Request(oversized, { headers: { Origin: SITE_ORIGIN } }))).status, 400);
  assert.equal(fetchCalls, 0);
});

test("rate limiting fails closed and blocks abusive callers before upstream requests", async () => {
  let fetchCalls = 0;
  const handle = handler({
    rateLimiter: { limit: async () => ({ success: false }) },
    fetchImpl: async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify(quoteResponse()), { status: 200 });
    },
  });
  const response = await handle(request(validParams));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "60");
  assert.equal(fetchCalls, 0);

  const noBinding = createZeroXPriceHandler({
    getApiKey: () => "server-only-test-key",
    allowedOrigins: [SITE_ORIGIN],
    fetchImpl: async () => {
      fetchCalls += 1;
      return new Response();
    },
  });
  assert.equal((await noBinding(request(validParams))).status, 503);
  assert.equal(fetchCalls, 0);
});

test("the Cloudflare entry point reads only the server-side secret and rate limiter bindings", async () => {
  const response = await workerFetch(request(validParams), {
    ZEROX_API_KEY: "",
    ALLOWED_ORIGINS: SITE_ORIGIN,
    RATE_LIMITER: allowRateLimit,
  });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "Source de cotation non configurée côté serveur.");
});

test("CORS permits only configured origins and supports read-only preflight", async () => {
  const handle = handler();
  const preflight = await handle(request({}, "OPTIONS"));
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), SITE_ORIGIN);
  assert.equal(preflight.headers.get("access-control-allow-methods"), "GET, OPTIONS");
  assert.equal((await handle(new Request(
    `https://quotes.example.test/api/swap/price?${new URLSearchParams(validParams)}`,
  ))).status, 403);
  assert.equal((await handle(new Request("https://quotes.example.test/api/swap/price", {
    method: "OPTIONS",
  }))).status, 403);
  assert.equal((await handle(request(validParams, "GET", {
    Origin: "https://attacker.example",
  }))).status, 403);
  assert.equal((await handle(request(validParams, "POST"))).status, 405);
});

test("missing secrets, upstream errors, invalid quotes, and timeouts return safe errors", async () => {
  let fetchCalls = 0;
  const unconfigured = handler({
    getApiKey: () => "",
    fetchImpl: async () => {
      fetchCalls += 1;
      return new Response();
    },
  });
  assert.equal((await unconfigured(request(validParams))).status, 503);
  assert.equal(fetchCalls, 0);

  const upstreamError = handler({
    fetchImpl: async () => new Response("private provider details", { status: 429 }),
  });
  const upstreamFailure = await upstreamError(request(validParams));
  assert.equal(upstreamFailure.status, 502);
  assert.doesNotMatch(await upstreamFailure.text(), /private provider details|server-only-test-key/);

  const unsupportedPair = handler({
    fetchImpl: async () => new Response("provider token error", { status: 422 }),
  });
  const unavailable = await unsupportedPair(request(validParams));
  assert.equal(unavailable.status, 422);
  assert.deepEqual(await unavailable.json(), {
    status: "unavailable",
    error: "Cotation indisponible pour ce réseau ou cette paire.",
    upstreamStatus: 422,
    source: "0x Swap API v2",
    quotedAt: "2026-12-03T09:00:00.000Z",
  });

  const invalidQuote = handler({
    fetchImpl: async () => new Response(JSON.stringify(quoteResponse({
      buyAmount: "0",
    })), { status: 200 }),
  });
  assert.equal((await invalidQuote(request(validParams))).status, 502);

  const oversizedQuote = handler({
    fetchImpl: async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(65537));
        controller.close();
      },
    }), { status: 200 }),
  });
  assert.equal((await oversizedQuote(request(validParams))).status, 502);

  const timeout = handler({
    timeoutMs: 5,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    }),
  });
  const timeoutResponse = await timeout(request(validParams));
  assert.equal(timeoutResponse.status, 504);
  assert.match((await timeoutResponse.json()).error, /Délai dépassé/);
});

test("no liquidity returns an explicit unavailable status without an estimated price", async () => {
  const handle = handler({
    fetchImpl: async () => new Response(JSON.stringify({
      liquidityAvailable: false,
      zid: "provider-reference",
    }), { status: 200 }),
  });
  const response = await handle(request(validParams));
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, "unavailable");
  assert.equal(body.error, "Cotation indisponible pour ce réseau ou cette paire.");
  assert.equal(Object.hasOwn(body, "buyAmount"), false);
  assert.equal(Object.hasOwn(body, "route"), false);
});
