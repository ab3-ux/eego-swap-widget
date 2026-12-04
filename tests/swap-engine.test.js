"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../src/swap-engine.js");

const A = "0x0000000000000000000000000000000000000001";
const B = "0x0000000000000000000000000000000000000002";
const C = "0x0000000000000000000000000000000000000003";
const D = "0x0000000000000000000000000000000000000004";

test("parses exact token units and rejects unsafe amounts", () => {
  assert.equal(engine.parseUnits("1.25", 6), 1250000n);
  assert.equal(engine.formatUnits(1250000n, 6), "1.25");
  assert.equal(engine.calculateUnitPrice(10n ** 30n, 1n, 18, 18), "<0.000000000000000001");
  assert.throws(() => engine.parseUnits("1.0000001", 6), /décimales/);
  assert.throws(() => engine.parseUnits("-1", 18), /Montant/);
  assert.throws(() => engine.parseUnits("0", 18), /supérieur à zéro/);
});

test("the route engine accepts all six inventoried chain IDs", () => {
  for (const chainId of [56, 8453, 1440000, 137, 10, 42161]) {
    assert.doesNotThrow(() => engine.findRoutes({
      pools: [],
      fromToken: A,
      toToken: B,
      amountIn: 1n,
      chainId,
      blockNumber: 1,
    }));
  }
});

test("the default quote provider allowlist contains the five documented 0x EVM networks only", () => {
  assert.deepEqual(engine.DEFAULT_QUOTE_CHAIN_IDS, [8453, 137, 56, 10, 42161]);
  const client = engine.createQuoteClient({
    endpoint: "/api/swap/price",
    fetchImpl: async () => ({ ok: true, json: async () => ({}) }),
  });
  assert.deepEqual(client.supportedChainIds, [8453, 137, 56, 10, 42161]);
  assert.equal(client.supportedChainIds.includes(1440000), false);
});

test("finds direct, indirect, and multi-hop routes from actual pool reserves", () => {
  const pools = [
    { id: "ab", chainId: 8453, blockNumber: 123, token0: A, token1: B, reserve0: 1000000n, reserve1: 2000000n, feeBps: 30 },
    { id: "ac", chainId: 8453, blockNumber: 123, token0: A, token1: C, reserve0: 1000000n, reserve1: 3000000n, feeBps: 30 },
    { id: "cb", chainId: 8453, blockNumber: 123, token0: C, token1: B, reserve0: 3000000n, reserve1: 2000000n, feeBps: 30 },
    { id: "cd", chainId: 8453, blockNumber: 123, token0: C, token1: D, reserve0: 3000000n, reserve1: 1000000n, feeBps: 30 },
    { id: "db", chainId: 8453, blockNumber: 123, token0: D, token1: B, reserve0: 1000000n, reserve1: 2000000n, feeBps: 30 },
  ];
  const routes = engine.findRoutes({ pools, fromToken: A, toToken: B, amountIn: 1000n, maxHops: 3, chainId: 8453, blockNumber: 123 });
  assert.equal(routes.some((route) => route.hops === 1), true);
  assert.equal(routes.some((route) => route.hops === 2), true);
  assert.equal(routes.some((route) => route.hops === 3), true);
  assert.equal(routes[0].amountOut >= routes.at(-1).amountOut, true);
});

test("empty or inadequate pool reserves never produce a route", () => {
  const pools = [
    { id: "empty", chainId: 8453, blockNumber: 123, token0: A, token1: B, reserve0: 0n, reserve1: 500n, feeBps: 30 },
  ];
  assert.deepEqual(engine.findRoutes({ pools, fromToken: A, toToken: B, amountIn: 10n, chainId: 8453, blockNumber: 123 }), []);
  const liquidPool = [
    { id: "small", chainId: 8453, blockNumber: 123, token0: A, token1: B, reserve0: 1000n, reserve1: 1000n, feeBps: 30 },
  ];
  assert.deepEqual(engine.findRoutes({
    pools: liquidPool, fromToken: A, toToken: B, amountIn: 1000n, chainId: 8453, blockNumber: 123, maxPriceImpactBps: 500,
  }), []);
  assert.throws(() => engine.findRoutes({
    pools: [{ ...liquidPool[0], feeBps: 10000 }], fromToken: A, toToken: B, amountIn: 10n, chainId: 8453, blockNumber: 123,
  }), /Données de pool invalides/);
  assert.throws(() => engine.findRoutes({
    pools: [], fromToken: A, toToken: B, amountIn: 10n, chainId: 1,
  }), /Tokens ou pools invalides/);
});

test("V2 pool snapshots require the configured chain, deployed pair, expected factory, and reserves", async () => {
  const provider = {
    getNetwork: async () => ({ chainId: 8453 }),
    getBlockNumber: async () => 123,
    getCode: async (address, blockNumber) => [A, B, C, D].includes(address) && blockNumber === 123 ? "0x6000" : "0x",
  };
  class Pair {
    async factory() { return D; }
    async token0() { return A; }
    async token1() { return B; }
    async getReserves() { return { reserve0: 1000n, reserve1: 2000n }; }
  }
  const snapshot = await engine.readV2PoolSnapshot({
    provider, ContractClass: Pair, address: C, expectedFactory: D, expectedChainId: 8453, feeBps: 30,
  });
  assert.equal(snapshot.reserve0, 1000n);
  assert.equal(snapshot.blockNumber, 123);
  await assert.rejects(engine.readV2PoolSnapshot({
    provider, ContractClass: Pair, address: C, expectedFactory: A, expectedChainId: 8453, feeBps: 30,
  }), /factory DEX attendu/);
  await assert.rejects(engine.readV2PoolSnapshot({
    provider: { ...provider, getNetwork: async () => ({ chainId: 137 }) },
    ContractClass: Pair, address: C, expectedFactory: D, expectedChainId: 8453, feeBps: 30,
  }), /Réseau RPC incorrect/);
  await assert.rejects(engine.readV2PoolSnapshot({
    provider, ContractClass: Pair, address: C, expectedFactory: D, expectedChainId: 8453, feeBps: 30,
    blockNumber: 120, maxBlockAgeBlocks: 1,
  }), /Snapshot de pool trop ancien/);
  class EmptyPair extends Pair {
    async getReserves() { return { reserve0: 0n, reserve1: 2000n }; }
  }
  await assert.rejects(engine.readV2PoolSnapshot({
    provider, ContractClass: EmptyPair, address: C, expectedFactory: D, expectedChainId: 8453, feeBps: 30,
  }), /sans réserves utilisables/);
});

test("pool inspection distinguishes nonexistent, empty, liquid, and unverifiable pools", async () => {
  const provider = {
    getNetwork: async () => ({ chainId: 8453 }),
    getBlockNumber: async () => 123,
    getCode: async (address) => [A, B, C, D].includes(address) ? "0x6000" : "0x",
  };
  class Pair {
    async getPair() { return C; }
    async factory() { return D; }
    async token0() { return A; }
    async token1() { return B; }
    async getReserves() { return { reserve0: 1000n, reserve1: 2000n }; }
  }
  const options = {
    provider, ContractClass: Pair, factory: D, tokenA: A, tokenB: B,
    chainId: 8453, feeBps: 30, protocol: "Test DEX",
  };
  const liquid = await engine.inspectV2Pool(options);
  assert.equal(liquid.status, "liquid");
  assert.equal(liquid.poolAddress, C);
  assert.equal(liquid.blockNumber, 123);
  assert.ok(Date.parse(liquid.checkedAt));

  class MissingPair extends Pair {
    async getPair() { return "0x0000000000000000000000000000000000000000"; }
  }
  assert.equal((await engine.inspectV2Pool({ ...options, ContractClass: MissingPair })).status, "nonexistent");

  class EmptyPair extends Pair {
    async getReserves() { return { reserve0: 0n, reserve1: 2000n }; }
  }
  assert.equal((await engine.inspectV2Pool({ ...options, ContractClass: EmptyPair })).status, "empty");

  const rpcFailure = await engine.inspectV2Pool({
    ...options,
    provider: { getNetwork: async () => { throw new Error("RPC timeout"); } },
  });
  assert.equal(rpcFailure.status, "unverifiable");
  assert.match(rpcFailure.reason, /RPC timeout/);
});

test("V3 pool inspection verifies chain, factory mapping, pair, fee, active liquidity, and snapshot block", async () => {
  const provider = {
    getNetwork: async () => ({ chainId: 8453 }),
    getBlockNumber: async () => 123,
    getCode: async () => "0x6000",
  };
  class V3Pool {
    constructor(address) { this.address = address; }
    async factory() { return this.address === C ? D : undefined; }
    async token0() { return A; }
    async token1() { return B; }
    async fee() { return 500; }
    async liquidity() { return 900n; }
    async getPool() { return C; }
    async balanceOf() { return 1000n; }
  }
  const options = {
    provider, ContractClass: V3Pool, factory: D, poolAddress: C,
    tokenA: A, tokenB: B, chainId: 8453, fee: 500, protocol: "Test V3",
  };
  const snapshot = await engine.inspectV3Pool(options);
  assert.equal(snapshot.status, "liquid");
  assert.equal(snapshot.poolAddress, C);
  assert.equal(snapshot.activeLiquidity, 900n);
  assert.equal(snapshot.balance0, 1000n);
  assert.equal(snapshot.balance1, 1000n);
  assert.equal(snapshot.blockNumber, 123);
  assert.ok(Date.parse(snapshot.checkedAt));

  class EmptyPool extends V3Pool {
    async liquidity() { return 0n; }
  }
  assert.equal((await engine.inspectV3Pool({
    ...options, ContractClass: EmptyPool,
  })).status, "empty");

  class WrongFactoryPool extends V3Pool {
    async getPool() { return A; }
  }
  const wrongMapping = await engine.inspectV3Pool({
    ...options, ContractClass: WrongFactoryPool,
  });
  assert.equal(wrongMapping.status, "unverifiable");
  assert.match(wrongMapping.reason, /factory ne confirme pas/);

  const rpcFailure = await engine.inspectV3Pool({
    ...options,
    provider: { getNetwork: async () => { throw new Error("RPC timeout"); } },
  });
  assert.equal(rpcFailure.status, "unverifiable");
  assert.match(rpcFailure.reason, /RPC timeout/);
});

test("route quote output accounts for token decimals and reports theoretical price impact", () => {
  const quote = engine.calculateRouteQuote({
    pools: [{
      id: "decimal-pair", chainId: 8453, blockNumber: 123,
      token0: A, token1: B, reserve0: 1000000000n,
      reserve1: 2000000000000000000n, feeBps: 30,
    }],
    fromToken: A, toToken: B, amountIn: 1000000n,
    fromDecimals: 6, toDecimals: 18, chainId: 8453, blockNumber: 123,
  });
  assert.equal(quote.available, true);
  assert.match(quote.estimatedAmountOut, /^0\.00199/);
  assert.match(quote.estimatedPrice, /^0\.00199/);
  assert.ok(quote.priceImpactBps >= 0);
});

test("validates a routed quote and rejects missing liquidity, wrong assets, and excessive slippage", () => {
  const quote = {
    status: "indicative",
    quoteType: "indicative",
    chainId: 8453,
    sellToken: A,
    buyToken: B,
    sellAmount: "1000",
    buyAmount: "2000",
    minBuyAmount: "1990",
    source: "Test quote provider",
    quotedAt: new Date().toISOString(),
    liquidityAvailable: true,
    issues: { simulationIncomplete: false, invalidSourcesPassed: [] },
    route: { fills: [{ from: A, to: C, source: "DEX A" }, { from: C, to: B, source: "DEX B" }] },
  };
  const expected = { chainId: 8453, sellToken: A, buyToken: B, sellAmount: "1000", slippageBps: 100 };
  assert.equal(engine.validateQuote(quote, expected), quote);
  assert.throws(() => engine.validateQuote({ ...quote, transaction: { data: "0x" } }, expected), /réponse de transaction/);
  assert.throws(() => engine.validateQuote({ ...quote, liquidityAvailable: false }, expected), /Liquidité/);
  assert.throws(() => engine.validateQuote({
    ...quote, issues: { invalidSourcesPassed: [] },
  }, expected), /simulation de cotation est incomplète/);
  assert.throws(() => engine.validateQuote({
    ...quote, issues: { simulationIncomplete: false },
  }, expected), /source DEX invalide/);
  assert.throws(() => engine.validateQuote({ ...quote, buyToken: D }, expected), /token acheté/);
  assert.throws(() => engine.validateQuote(quote, { ...expected, slippageBps: 600 }), /Slippage/);
  assert.throws(() => engine.validateQuote({
    ...quote,
    route: { fills: [{ from: C, to: B, source: "DEX" }] },
  }, expected), /ne relient pas/);
  assert.throws(() => engine.validateQuote({ ...quote, minBuyAmount: "1800" }, expected), /slippage demandé/);
  assert.throws(() => engine.validateQuote({
    ...quote,
    quotedAt: new Date(Date.now() - 60000).toISOString(),
  }, expected), /périmée/);
  assert.throws(() => engine.validateQuote({ ...quote, source: "" }, expected), /Source de cotation absente/);
  assert.throws(() => engine.validateQuote({ ...quote, quotedAt: undefined }, expected), /horodatage invalide/);
});

test("quote service stays unavailable until a proxy is explicitly configured", async () => {
  const client = engine.createQuoteClient();
  assert.equal(client.configured, false);
  await assert.rejects(client.getQuote({}), /proxy sécurisé requis/);
});

test("configured quote requests include only read-only quote fields and slippage", async () => {
  let requestedUrl;
  const client = engine.createQuoteClient({
    endpoint: "/api/swap/price",
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return { ok: true, json: async () => ({ liquidityAvailable: true }) };
    },
  });
  assert.equal(client.configured, true);
  await client.getQuote({
    chainId: 8453, sellToken: A, buyToken: B, sellAmount: "1000", slippageBps: 50,
  });
  assert.equal(requestedUrl.pathname, "/api/swap/price");
  assert.equal(requestedUrl.searchParams.get("slippageBps"), "50");
  assert.equal(requestedUrl.searchParams.has("apiKey"), false);
  await assert.rejects(client.getQuote({
    chainId: 8453, sellToken: A, buyToken: B, sellAmount: "1000", slippageBps: 900,
  }), /Slippage/);
  const failingClient = engine.createQuoteClient({
    endpoint: "/api/swap/price",
    fetchImpl: async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: "Unauthorized" }),
    }),
  });
  await assert.rejects(failingClient.getQuote({
    chainId: 8453, sellToken: A, buyToken: B, sellAmount: "1000", slippageBps: 50,
  }), /HTTP 401/);
  await assert.rejects(client.getQuote({
    chainId: 1440000, sellToken: A, buyToken: B, sellAmount: "1000", slippageBps: 50,
  }), /non pris en charge/);
  let crossOriginUrl;
  const unavailableClient = engine.createQuoteClient({
    endpoint: "https://eego-swap-quote-proxy.example.workers.dev/api/swap/price",
    fetchImpl: async (url) => {
      crossOriginUrl = new URL(url);
      return {
        ok: true,
        json: async () => ({
          status: "unavailable",
          error: "Cotation indisponible pour ce réseau ou cette paire.",
        }),
      };
    },
  });
  await assert.rejects(unavailableClient.getQuote({
    chainId: 8453, sellToken: A, buyToken: B, sellAmount: "1000", slippageBps: 50,
  }), /Cotation indisponible pour ce réseau ou cette paire/);
  assert.equal(crossOriginUrl.origin, "https://eego-swap-quote-proxy.example.workers.dev");
  const timeoutClient = engine.createQuoteClient({
    endpoint: "/api/swap/price",
    fetchImpl: async () => ({
      ok: false,
      status: 504,
      json: async () => ({ error: "Délai dépassé." }),
    }),
  });
  await assert.rejects(timeoutClient.getQuote({
    chainId: 8453, sellToken: A, buyToken: B, sellAmount: "1000", slippageBps: 50,
  }), /Délai dépassé/);
});

test("transaction validation is permanently disabled", () => {
  assert.throws(() => engine.validateTransactionPayload(), /désactivées/);
});
