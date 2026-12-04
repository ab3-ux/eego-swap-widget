(function (root, factory) {
  const catalog = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = catalog;
  } else {
    root.EegoTokenCatalog = catalog;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CHAINS = Object.freeze({
    8453: Object.freeze({
      id: 8453,
      key: "base",
      name: "Base Mainnet",
      nativeSymbol: "ETH",
      rpcUrl: "https://base-rpc.publicnode.com",
      explorerUrl: "https://basescan.org",
    }),
    137: Object.freeze({
      id: 137,
      key: "polygon",
      name: "Polygon PoS",
      nativeSymbol: "POL",
      rpcUrl: "https://polygon-bor-rpc.publicnode.com",
      explorerUrl: "https://polygonscan.com",
    }),
    56: Object.freeze({
      id: 56,
      key: "bsc",
      name: "BNB Smart Chain",
      nativeSymbol: "BNB",
      rpcUrl: "https://bsc-dataseed.binance.org",
      explorerUrl: "https://bscscan.com",
    }),
    10: Object.freeze({
      id: 10,
      key: "optimism",
      name: "Optimism",
      nativeSymbol: "ETH",
      rpcUrl: "https://mainnet.optimism.io",
      explorerUrl: "https://optimistic.etherscan.io",
    }),
    42161: Object.freeze({
      id: 42161,
      key: "arbitrum-one",
      name: "Arbitrum One",
      nativeSymbol: "ETH",
      rpcUrl: "https://arbitrum-one-rpc.publicnode.com",
      explorerUrl: "https://arbiscan.io",
    }),
    1440000: Object.freeze({
      id: 1440000,
      key: "xrpl-evm",
      name: "XRPL EVM Sidechain",
      nativeSymbol: "XRP",
      rpcUrl: "https://rpc.xrplevm.org",
      explorerUrl: "https://explorer.xrplevm.org",
    }),
  });

  const KNOWN_CHAINS = Object.freeze({
    ...CHAINS,
    1: Object.freeze({
      id: 1,
      key: "ethereum",
      name: "Ethereum Mainnet",
      nativeSymbol: "ETH",
      explorerUrl: "https://etherscan.io",
    }),
  });

  const CONTRACT_REGISTRY = Object.freeze([
    Object.freeze({
      id: "eego-base",
      chainId: 8453,
      address: "0x2b576C83E722e8E7A07836353b51cB3FC31408ce",
      name: "EEGO (Base)",
      symbol: "EEGO",
      decimals: 18,
      kind: "erc20-token",
      category: "project",
      source: "current-project-configuration",
      metadataStatus: "unverified",
      selectable: true,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "fg-polygon",
      chainId: 137,
      address: "0xdc209cda9a60370a2a97577c75c051221db0b623",
      name: "FG (fing)",
      symbol: "FG",
      decimals: 18,
      kind: "erc20-token",
      category: "project",
      source: "current-project-configuration",
      metadataStatus: "unverified",
      selectable: true,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "bep-bsc",
      chainId: 56,
      address: "0xeb94a7de26bc2d1522cea11985ea628a84d25fd1",
      name: "BEP (BSC)",
      symbol: "BEP",
      decimals: 18,
      kind: "erc20-token",
      category: "project",
      source: "current-project-configuration",
      metadataStatus: "unverified",
      selectable: true,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "thirdweb-sleepi-bsc",
      inventoryLabel: "Sleepi",
      chainId: 56,
      address: "0xEb94A7De26Bc2d1522Cea11985ea628A84D25FD1",
      name: "Sleepi",
      symbol: "Sei",
      decimals: 18,
      kind: "erc20-token",
      category: "thirdweb-reported",
      source: "user-provided-thirdweb-inventory-and-read-only-rpc-2026-12-03",
      metadataStatus: "rpc-verified-2026-12-03",
      selectable: false,
      deploymentPlatform: "thirdweb-reported",
    }),
    Object.freeze({
      id: "thirdweb-eego-base",
      inventoryLabel: "Eego",
      chainId: 8453,
      address: "0x2b576C83E722e8E7A07836353b51cB3FC31408ce",
      name: "Eego",
      symbol: "Ego",
      decimals: 18,
      kind: "erc20-token",
      category: "thirdweb-reported",
      source: "user-provided-thirdweb-inventory-and-read-only-rpc-2026-12-03",
      metadataStatus: "rpc-verified-2026-12-03",
      selectable: false,
      deploymentPlatform: "thirdweb-reported",
    }),
    Object.freeze({
      id: "thirdweb-gramz-xrpl-evm",
      inventoryLabel: "Gramz",
      chainId: 1440000,
      address: "0xa3d27fdE75b623593DC6700d45d4c96E90efD386",
      name: "Gramz",
      symbol: "Grz",
      decimals: 18,
      kind: "erc20-token",
      category: "thirdweb-reported",
      source: "user-provided-thirdweb-inventory-and-read-only-rpc-2026-12-03",
      metadataStatus: "rpc-verified-2026-12-03",
      selectable: true,
      deploymentPlatform: "thirdweb-reported",
    }),
    Object.freeze({
      id: "thirdweb-fing-polygon",
      inventoryLabel: "Fing",
      chainId: 137,
      address: "0xDc209cdA9a60370a2a97577c75c051221Db0b623",
      name: "Fing",
      symbol: "Fg",
      decimals: 18,
      kind: "erc20-token",
      category: "thirdweb-reported",
      source: "user-provided-thirdweb-inventory-and-read-only-rpc-2026-12-03",
      metadataStatus: "rpc-verified-2026-12-03",
      selectable: false,
      deploymentPlatform: "thirdweb-reported",
    }),
    Object.freeze({
      id: "thirdweb-op-ether-optimism",
      inventoryLabel: "OP Ether",
      chainId: 10,
      address: "0xE4aA2536426F6872D9CA21c0491f7BB543ae2807",
      name: "Sheech",
      symbol: "",
      decimals: 18,
      kind: "erc20-token",
      category: "thirdweb-reported",
      source: "user-provided-thirdweb-inventory-and-read-only-rpc-2026-12-03",
      metadataStatus: "rpc-verified-2026-12-03",
      selectable: true,
      deploymentPlatform: "thirdweb-reported",
    }),
    Object.freeze({
      id: "thirdweb-beego-base",
      inventoryLabel: "Beego",
      chainId: 8453,
      address: "0xb518047FF392545FCBD29480Dc17cA4cadF8fEf4",
      name: "beego",
      symbol: "beego",
      decimals: 18,
      kind: "erc20-token",
      category: "thirdweb-reported",
      source: "user-provided-thirdweb-inventory-and-read-only-rpc-2026-12-03",
      metadataStatus: "rpc-verified-2026-12-03",
      selectable: true,
      deploymentPlatform: "thirdweb-reported",
    }),
    Object.freeze({
      id: "thirdweb-ok-arbitrum-one",
      inventoryLabel: "OK",
      chainId: 42161,
      address: "0x31Bc17E121f494A024a1FE4AD90Bb6f6D9841bF1",
      name: "Lock",
      symbol: "Ok",
      decimals: 18,
      kind: "erc20-token",
      category: "thirdweb-reported",
      source: "user-provided-thirdweb-inventory-and-read-only-rpc-2026-12-03",
      metadataStatus: "rpc-verified-2026-12-03",
      selectable: true,
      deploymentPlatform: "thirdweb-reported",
    }),
    Object.freeze({
      id: "historical-eego-base",
      name: null,
      symbol: "EEGO",
      decimals: 18,
      chainId: 8453,
      address: "0x2b57ea32e5b38038b36873327177d6ba08ce901b",
      kind: "erc20-token",
      category: "historical-candidate",
      source: "historical-ui-configuration-with-simulated-market-data",
      metadataStatus: "unverified-historical-candidate",
      selectable: false,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "historical-fg-polygon",
      name: null,
      symbol: "FG",
      decimals: 18,
      chainId: 137,
      address: "0xdc20078972b9a10ff0ec7ec36ab43494b6230f30",
      kind: "erc20-token",
      category: "historical-candidate",
      source: "historical-ui-configuration-with-simulated-market-data",
      metadataStatus: "unverified-historical-candidate",
      selectable: false,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "historical-cake-bsc",
      name: "PancakeSwap Token",
      symbol: "Cake",
      decimals: 18,
      chainId: 56,
      address: "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82",
      kind: "erc20-token",
      category: "external",
      source: "historical-ui-configuration-and-read-only-rpc-2026-12-03",
      metadataStatus: "rpc-verified-2026-12-03",
      selectable: false,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "historical-wrapped-polygon",
      name: null,
      symbol: null,
      decimals: null,
      chainId: 137,
      address: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
      kind: "erc20-token",
      category: "external-reference",
      source: "historical-ui-configuration-labelled-wpol",
      metadataStatus: "unverified-reference",
      selectable: false,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "historical-uniswap-v3-base-router",
      name: "Uniswap V3 router (historical configuration reference)",
      chainId: 8453,
      address: "0x2626664c2603336E57B271c5C0b26F421741e481",
      kind: "dex-router",
      category: "external-reference",
      source: "current-and-historical-ui-configuration",
      metadataStatus: "unverified-reference",
      selectable: false,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "historical-sushiswap-polygon-router",
      name: "SushiSwap router (référence de configuration)",
      chainId: 137,
      address: "0x1b02dA8Cb0d097eB8D57A175b88c7D8b47997506",
      kind: "dex-router",
      category: "external-reference",
      source: "current-and-historical-ui-configuration",
      metadataStatus: "unverified-reference",
      selectable: false,
    }),
    Object.freeze({
      id: "historical-pancakeswap-v2-bsc-router",
      name: "PancakeSwap V2 router (référence de configuration)",
      chainId: 56,
      address: "0x10ED43C718714eb63d5aA57B78B54704E256024E",
      kind: "dex-router",
      category: "external-reference",
      source: "current-project-configuration",
      metadataStatus: "unverified-reference",
      selectable: false,
    }),
    Object.freeze({
      id: "historical-pancakeswap-v3-bsc-router",
      name: "PancakeSwap V3 router (ancienne configuration)",
      chainId: 56,
      address: "0x13f4EA83D0bd40E75C8222255bc855a974568Dd4",
      kind: "dex-router",
      category: "external-reference",
      source: "historical-ui-configuration",
      metadataStatus: "unverified-reference",
      selectable: false,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "historical-polygon-v3-router",
      name: "Router V3 déclaré pour Polygon (DEX à confirmer)",
      chainId: 137,
      address: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
      kind: "dex-router",
      category: "external-reference",
      source: "historical-ui-configuration",
      metadataStatus: "unverified-reference",
      selectable: false,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "historical-polygon-pool-candidate",
      name: "Pool FG/WPOL revendiqué dans l'ancienne configuration",
      chainId: 137,
      address: "0xb02e64dF0482ad99c9CC93326a9deB16827B0960",
      kind: "pool-candidate",
      category: "historical-candidate",
      source: "historical-ui-configuration",
      metadataStatus: "pool-and-reserves-unverified",
      claimedFeeTier: 3000,
      selectable: false,
      deploymentPlatform: "unknown",
    }),
    Object.freeze({
      id: "historical-ethereum-v2-router",
      name: "Router address from historical starter template (network unspecified)",
      chainId: null,
      address: "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D",
      kind: "dex-router",
      category: "template-reference",
      source: "historical-starter-template",
      metadataStatus: "network-unverified",
      selectable: false,
      deploymentPlatform: "unknown",
    }),
  ]);

  const TOKENS = Object.freeze(CONTRACT_REGISTRY.filter((record) => record.selectable));
  const CONTRACT_REFERENCES = Object.freeze(CONTRACT_REGISTRY.filter((record) => !record.selectable));
  const POOL_CANDIDATES = Object.freeze([
    Object.freeze({
      tokenAddress: "0xeb94a7de26bc2d1522cea11985ea628a84d25fd1",
      chainId: 56,
      poolAddress: "0x7f4e9d48659b8c0215cf044285c5fb9d534f6054",
      factory: "0xca143ce32fe78f1f7019d7d551a6402fc5350c73",
      tokenA: "0xeb94a7de26bc2d1522cea11985ea628a84d25fd1",
      tokenB: "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c",
      protocol: "PancakeSwap V2",
      kind: "v2",
      feeBps: null,
      discoverySource: "GeckoTerminal",
    }),
    Object.freeze({
      tokenAddress: "0xdc209cda9a60370a2a97577c75c051221db0b623",
      chainId: 137,
      poolAddress: "0xb02e64df0482ad99c9cc93326a9deb16827b0960",
      factory: "0x917933899c6a5f8e37f31e19f92cdbff7e8ff0e2",
      tokenA: "0xdc209cda9a60370a2a97577c75c051221db0b623",
      tokenB: "0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270",
      protocol: "SushiSwap V3",
      kind: "v3",
      fee: 100,
      discoverySource: "GeckoTerminal",
    }),
    Object.freeze({
      tokenAddress: "0xe4aa2536426f6872d9ca21c0491f7bb543ae2807",
      chainId: 10,
      poolAddress: "0x4b76b606e3d1960e6ecb23b8bacf0105cf8c87f9",
      factory: "0x9c6522117e2ed1fe5bdb72bb0ed5e3f2bde7dbe0",
      tokenA: "0xe4aa2536426f6872d9ca21c0491f7bb543ae2807",
      tokenB: "0x4200000000000000000000000000000000000042",
      protocol: "SushiSwap V3",
      kind: "v3",
      fee: 500,
      discoverySource: "GeckoTerminal",
    }),
  ]);
  const CONTRACT_KINDS = Object.freeze([
    "erc20-token",
    "dex-router",
    "pool-candidate",
  ]);

  const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;

  function isAddress(address) {
    return typeof address === "string" && ADDRESS_PATTERN.test(address);
  }

  function isSupportedChain(chainId) {
    return Object.prototype.hasOwnProperty.call(CHAINS, Number(chainId));
  }

  function validateContractRecord(record) {
    if (!record || typeof record !== "object" || !isAddress(record.address)) {
      throw new Error("Adresse de contrat invalide.");
    }
    if (!CONTRACT_KINDS.includes(record.kind)) {
      throw new Error("Type de contrat inconnu.");
    }
    if (record.chainId != null &&
        (!Number.isInteger(Number(record.chainId)) || !KNOWN_CHAINS[Number(record.chainId)])) {
      throw new Error("Chain ID inconnu.");
    }
    if (record.kind === "erc20-token" && record.decimals != null &&
        (!Number.isInteger(record.decimals) || record.decimals < 0 || record.decimals > 255)) {
      throw new Error("Décimales ERC-20 invalides.");
    }
    return true;
  }

  function findDuplicates(tokens) {
    const counts = new Map();
    for (const token of tokens) {
      const key = `${token.chainId ?? "unknown"}:${String(token.address).toLowerCase()}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return tokens.filter((token) =>
      counts.get(`${token.chainId ?? "unknown"}:${String(token.address).toLowerCase()}`) > 1
    );
  }

  function addManualToken(tokens, input) {
    const chainId = Number(input.chainId);
    if (!isSupportedChain(chainId)) throw new Error("Réseau non pris en charge.");
    if (!isAddress(input.address)) throw new Error("Adresse de contrat invalide.");
    const alreadyKnown = [...CONTRACT_REGISTRY, ...tokens].some((token) =>
      Number(token.chainId) === chainId &&
      token.address.toLowerCase() === input.address.toLowerCase()
    );
    if (alreadyKnown) {
      throw new Error("Ce contrat est déjà présent dans l'inventaire de ce réseau.");
    }

    const decimals = input.decimals === "" || input.decimals == null
      ? null
      : Number(input.decimals);
    if (decimals !== null && (!Number.isInteger(decimals) || decimals < 0 || decimals > 255)) {
      throw new Error("Les décimales doivent être un entier entre 0 et 255.");
    }

    const name = typeof input.name === "string" ? input.name.trim() : "";
    const symbol = typeof input.symbol === "string" ? input.symbol.trim() : "";
    const token = Object.freeze({
      id: `manual-${chainId}-${input.address.toLowerCase()}`,
      chainId,
      address: input.address,
      name: name || null,
      symbol: symbol || null,
      decimals,
      kind: "erc20-token",
      category: "external",
      source: "manual",
      metadataStatus: "unverified",
      selectable: true,
      deploymentPlatform: "unknown",
    });
    return [...tokens, token];
  }

  function compareMetadata(token, onChain) {
    const differences = [];
    for (const field of ["name", "symbol", "decimals"]) {
      if (token[field] != null && String(token[field]) !== String(onChain[field])) {
        differences.push({
          field,
          catalog: token[field],
          onChain: onChain[field],
        });
      }
    }
    return differences;
  }

  async function readContractCode(contract, provider) {
    if (!isAddress(contract.address)) throw new Error("Adresse de contrat invalide.");
    const chain = KNOWN_CHAINS[Number(contract.chainId)];
    if (!chain?.rpcUrl) throw new Error("Réseau non pris en charge.");
    const network = await provider.getNetwork();
    if (Number(network.chainId) !== Number(contract.chainId)) {
      throw new Error(`Réseau RPC incorrect : attendu ${contract.chainId}, reçu ${network.chainId}.`);
    }

    const bytecode = await provider.getCode(contract.address);
    if (!bytecode || bytecode === "0x") {
      throw new Error("Aucun contrat déployé à cette adresse sur ce réseau.");
    }
    return { chainId: Number(contract.chainId), bytecodeBytes: (bytecode.length - 2) / 2 };
  }

  async function readOnChainMetadata(token, provider, ContractClass) {
    if (!isAddress(token.address)) throw new Error("Adresse de contrat invalide.");
    const code = await readContractCode(token, provider);

    if (typeof ContractClass !== "function") {
      throw new Error("Client EVM indisponible pour lire les métadonnées.");
    }
    const contract = new ContractClass(token.address, [
      "function name() view returns (string)",
      "function symbol() view returns (string)",
      "function decimals() view returns (uint8)",
    ], provider);
    let name;
    let symbol;
    let decimals;
    try {
      [name, symbol, decimals] = await Promise.all([
        contract.name(),
        contract.symbol(),
        contract.decimals(),
      ]);
    } catch (error) {
      const detail = error instanceof Error && error.message ? ` ${error.message}` : "";
      throw new Error(`Contrat déployé, mais métadonnées ERC-20 indisponibles.${detail}`);
    }
    const metadata = { name, symbol, decimals: Number(decimals) };
    return { code, metadata, differences: compareMetadata(token, metadata) };
  }

  return Object.freeze({
    CHAINS,
    KNOWN_CHAINS,
    CONTRACT_REGISTRY,
    TOKENS,
    CONTRACT_REFERENCES,
    POOL_CANDIDATES,
    isAddress,
    isSupportedChain,
    validateContractRecord,
    findDuplicates,
    addManualToken,
    compareMetadata,
    readContractCode,
    readOnChainMetadata,
  });
});
