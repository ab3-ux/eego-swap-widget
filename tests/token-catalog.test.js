"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const catalog = require("../src/token-catalog.js");

test("catalog exposes seven unique contracts across the inventoried networks", () => {
  assert.deepEqual(catalog.TOKENS.map(({ chainId, symbol }) => [chainId, symbol]), [
    [8453, "EEGO"],
    [137, "FG"],
    [56, "BEP"],
    [1440000, "Grz"],
    [10, ""],
    [8453, "beego"],
    [42161, "Ok"],
  ]);
  assert.equal(catalog.TOKENS.every((token) => catalog.isAddress(token.address)), true);
  assert.deepEqual(Object.keys(catalog.CHAINS).map(Number).sort((a, b) => a - b),
    [10, 56, 137, 8453, 42161, 1440000]);
  assert.equal(catalog.TOKENS.length, new Set(catalog.TOKENS.map((token) =>
    `${token.chainId}:${token.address.toLowerCase()}`
  )).size);
});

test("the full contract registry preserves historical candidates and reports only known duplicate addresses", () => {
  assert.equal(catalog.CONTRACT_REGISTRY.every((record) => catalog.validateContractRecord(record)), true);
  assert.deepEqual(
    catalog.findDuplicates(catalog.CONTRACT_REGISTRY).map(({ id }) => id).sort(),
    [
      "bep-bsc",
      "eego-base",
      "fg-polygon",
      "thirdweb-eego-base",
      "thirdweb-fing-polygon",
      "thirdweb-sleepi-bsc",
    ]
  );
  assert.deepEqual(catalog.CONTRACT_REGISTRY.map(({ id, kind }) => [id, kind]), [
    ["eego-base", "erc20-token"],
    ["fg-polygon", "erc20-token"],
    ["bep-bsc", "erc20-token"],
    ["thirdweb-sleepi-bsc", "erc20-token"],
    ["thirdweb-eego-base", "erc20-token"],
    ["thirdweb-gramz-xrpl-evm", "erc20-token"],
    ["thirdweb-fing-polygon", "erc20-token"],
    ["thirdweb-op-ether-optimism", "erc20-token"],
    ["thirdweb-beego-base", "erc20-token"],
    ["thirdweb-ok-arbitrum-one", "erc20-token"],
    ["historical-eego-base", "erc20-token"],
    ["historical-fg-polygon", "erc20-token"],
    ["historical-cake-bsc", "erc20-token"],
    ["historical-wrapped-polygon", "erc20-token"],
    ["historical-uniswap-v3-base-router", "dex-router"],
    ["historical-sushiswap-polygon-router", "dex-router"],
    ["historical-pancakeswap-v2-bsc-router", "dex-router"],
    ["historical-pancakeswap-v3-bsc-router", "dex-router"],
    ["historical-polygon-v3-router", "dex-router"],
    ["historical-polygon-pool-candidate", "pool-candidate"],
    ["historical-ethereum-v2-router", "dex-router"],
  ]);

  const historicalEego = catalog.CONTRACT_REFERENCES.find((record) => record.id === "historical-eego-base");
  const historicalFg = catalog.CONTRACT_REFERENCES.find((record) => record.id === "historical-fg-polygon");
  assert.equal(historicalEego.address, "0x2b57ea32e5b38038b36873327177d6ba08ce901b");
  assert.equal(historicalFg.address, "0xdc20078972b9a10ff0ec7ec36ab43494b6230f30");
  assert.equal(historicalEego.selectable, false);
  assert.equal(historicalFg.selectable, false);
  assert.equal(catalog.TOKENS.some((token) => token.address === historicalEego.address), false);
  assert.equal(catalog.TOKENS.some((token) => token.address === historicalFg.address), false);
});

test("the seven user-provided contracts retain separate labels and reported metadata", () => {
  const contracts = catalog.CONTRACT_REGISTRY.filter((record) =>
    record.category === "thirdweb-reported"
  );
  assert.deepEqual(contracts.map(({ inventoryLabel, chainId, address, name, symbol, decimals }) =>
    [inventoryLabel, chainId, address, name, symbol, decimals]
  ), [
    ["Sleepi", 56, "0xEb94A7De26Bc2d1522Cea11985ea628A84D25FD1", "Sleepi", "Sei", 18],
    ["Eego", 8453, "0x2b576C83E722e8E7A07836353b51cB3FC31408ce", "Eego", "Ego", 18],
    ["Gramz", 1440000, "0xa3d27fdE75b623593DC6700d45d4c96E90efD386", "Gramz", "Grz", 18],
    ["Fing", 137, "0xDc209cdA9a60370a2a97577c75c051221Db0b623", "Fing", "Fg", 18],
    ["OP Ether", 10, "0xE4aA2536426F6872D9CA21c0491f7BB543ae2807", "Sheech", "", 18],
    ["Beego", 8453, "0xb518047FF392545FCBD29480Dc17cA4cadF8fEf4", "beego", "beego", 18],
    ["OK", 42161, "0x31Bc17E121f494A024a1FE4AD90Bb6f6D9841bF1", "Lock", "Ok", 18],
  ]);
  assert.deepEqual(contracts.filter((record) => record.selectable).map((record) => record.inventoryLabel),
    ["Gramz", "OP Ether", "Beego", "OK"]);
  assert.equal(contracts.every((record) =>
    record.metadataStatus === "rpc-verified-2026-12-03" &&
    record.deploymentPlatform === "thirdweb-reported"
  ), true);
  assert.equal(catalog.KNOWN_CHAINS[1440000].name, "XRPL EVM Sidechain");
  assert.deepEqual([10, 56, 137, 8453, 42161, 1440000].map(catalog.isSupportedChain),
    [true, true, true, true, true, true]);
});

test("indexed pool candidates are distinct from verified pool state and match inventoried token addresses", () => {
  assert.deepEqual(catalog.POOL_CANDIDATES.map(({ chainId, kind, protocol }) =>
    [chainId, kind, protocol]), [
    [56, "v2", "PancakeSwap V2"],
    [137, "v3", "SushiSwap V3"],
    [10, "v3", "SushiSwap V3"],
  ]);
  for (const candidate of catalog.POOL_CANDIDATES) {
    assert.equal(catalog.TOKENS.some((token) =>
      token.chainId === candidate.chainId &&
      token.address.toLowerCase() === candidate.tokenAddress.toLowerCase()
    ), true);
    assert.equal(candidate.discoverySource, "GeckoTerminal");
  }
});

test("known but unsupported networks and non-token contracts remain distinct", () => {
  assert.equal(catalog.KNOWN_CHAINS[1].name, "Ethereum Mainnet");
  assert.equal(catalog.isSupportedChain(1), false);
  assert.equal(catalog.isSupportedChain(8453), true);
  assert.equal(catalog.isSupportedChain(1440000), true);
  assert.throws(() => catalog.validateContractRecord({
    address: "0x0000000000000000000000000000000000000001",
    chainId: 999,
    kind: "dex-router",
  }), /Chain ID inconnu/);
  assert.throws(() => catalog.validateContractRecord({
    address: "invalid",
    chainId: 8453,
    kind: "erc20-token",
  }), /Adresse/);
  assert.throws(() => catalog.validateContractRecord({
    address: "0x0000000000000000000000000000000000000001",
    chainId: 8453,
    kind: "thirdweb-token",
  }), /Type de contrat inconnu/);
  assert.equal(catalog.CONTRACT_REFERENCES.some((record) => record.kind === "pool-candidate"), true);
  assert.throws(() => catalog.addManualToken([], {
    chainId: 1,
    address: "0x0000000000000000000000000000000000000001",
  }), /Réseau/);
});

test("historical external Cake metadata is kept separate from project tokens", () => {
  const cake = catalog.CONTRACT_REFERENCES.find((record) => record.id === "historical-cake-bsc");
  assert.deepEqual(
    [cake.chainId, cake.name, cake.symbol, cake.decimals, cake.category, cake.selectable],
    [56, "PancakeSwap Token", "Cake", 18, "external", false]
  );
  assert.equal(catalog.TOKENS.some((token) => token.address.toLowerCase() === cake.address.toLowerCase()), false);
});

test("duplicate detection is scoped to the same network and case-insensitive", () => {
  const [token] = catalog.TOKENS;
  assert.equal(catalog.findDuplicates([token, { ...token, address: token.address.toLowerCase() }]).length, 2);
  assert.equal(catalog.findDuplicates([token, { ...token, chainId: 137 }]).length, 0);
});

test("manual entries require a supported chain, valid address, and valid decimals", () => {
  assert.throws(() => catalog.addManualToken([], { chainId: 1, address: catalog.TOKENS[0].address }), /Réseau/);
  assert.throws(() => catalog.addManualToken([], { chainId: 8453, address: "0x1234" }), /Adresse/);
  assert.throws(() => catalog.addManualToken([], {
    chainId: 8453, address: "0x0000000000000000000000000000000000000001", decimals: 256,
  }), /décimales/);
  const token = catalog.addManualToken([], {
    chainId: 8453, address: "0x0000000000000000000000000000000000000001",
  })[0];
  assert.equal(token.category, "external");
  assert.equal(token.decimals, null);
});

test("manual entries cannot reclassify any known contract reference as an ERC-20 token", () => {
  const historical = catalog.CONTRACT_REFERENCES.find((record) => record.id === "historical-polygon-pool-candidate");
  assert.throws(() => catalog.addManualToken([], {
    chainId: historical.chainId,
    address: historical.address,
  }), /déjà présent/);
});

test("metadata comparison reports but never mutates catalog values", () => {
  const token = { name: "Configured", symbol: "CFG", decimals: 18 };
  const differences = catalog.compareMetadata(token, { name: "Chain name", symbol: "ONC", decimals: 6 });
  assert.deepEqual(differences.map(({ field }) => field), ["name", "symbol", "decimals"]);
  assert.deepEqual(token, { name: "Configured", symbol: "CFG", decimals: 18 });
});

test("on-chain metadata reads fail closed on an RPC chain mismatch", async () => {
  await assert.rejects(
    catalog.readOnChainMetadata(catalog.TOKENS[0], {
      getNetwork: async () => ({ chainId: 137 }),
      getCode: async () => "0x6000",
    }, function Contract() {}),
    /Réseau RPC incorrect/
  );
});

test("read-only contract checks validate network and deployed bytecode", async () => {
  const token = catalog.TOKENS[0];
  assert.deepEqual(await catalog.readContractCode(token, {
    getNetwork: async () => ({ chainId: 8453 }),
    getCode: async () => "0x60006000",
  }), { chainId: 8453, bytecodeBytes: 4 });

  await assert.rejects(catalog.readContractCode(token, {
    getNetwork: async () => ({ chainId: 137 }),
    getCode: async () => "0x6000",
  }), /Réseau RPC incorrect/);
  await assert.rejects(catalog.readContractCode(token, {
    getNetwork: async () => ({ chainId: 8453 }),
    getCode: async () => "0x",
  }), /Aucun contrat déployé/);

  const xrplToken = catalog.CONTRACT_REGISTRY.find((record) => record.chainId === 1440000);
  assert.equal((await catalog.readContractCode(xrplToken, {
    getNetwork: async () => ({ chainId: 1440000 }),
    getCode: async () => "0x6000",
  })).chainId, 1440000);
});

test("RPC failures are surfaced without treating unavailable metadata as valid", async () => {
  await assert.rejects(
    catalog.readOnChainMetadata(catalog.TOKENS[0], {
      getNetwork: async () => { throw new Error("RPC timeout"); },
      getCode: async () => "0x6000",
    }, function Contract() {}),
    /RPC timeout/
  );
});

test("metadata reads reject deployed contracts that do not expose the ERC-20 metadata interface", async () => {
  class NonTokenContract {
    async name() { throw new Error("call reverted"); }
    async symbol() { throw new Error("call reverted"); }
    async decimals() { throw new Error("call reverted"); }
  }
  await assert.rejects(catalog.readOnChainMetadata(catalog.TOKENS[0], {
    getNetwork: async () => ({ chainId: 8453 }),
    getCode: async () => "0x6000",
  }, NonTokenContract), /métadonnées ERC-20 indisponibles/);
});

test("on-chain metadata is returned separately and divergences are preserved", async () => {
  class Contract {
    async name() { return "On-chain EEGO"; }
    async symbol() { return "EEGO"; }
    async decimals() { return 18; }
  }
  const result = await catalog.readOnChainMetadata(catalog.TOKENS[0], {
    getNetwork: async () => ({ chainId: 8453 }),
    getCode: async () => "0x6000",
  }, Contract);
  assert.equal(result.metadata.name, "On-chain EEGO");
  assert.deepEqual(result.differences, [{
    field: "name", catalog: "EEGO (Base)", onChain: "On-chain EEGO",
  }]);
  assert.equal(catalog.TOKENS[0].name, "EEGO (Base)");
});
