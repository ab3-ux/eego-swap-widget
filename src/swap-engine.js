(function (root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = engine;
  } else {
    root.EegoSwapEngine = engine;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
  const MAX_SLIPPAGE_BPS = 500;
  const DEFAULT_MAX_PRICE_IMPACT_BPS = 1000;
  const EVM_CHAIN_IDS = Object.freeze([56, 8453, 1440000, 137, 10, 42161]);
  const DEFAULT_QUOTE_CHAIN_IDS = Object.freeze([8453, 137, 56, 10, 42161]);
  const DEFAULT_MAX_QUOTE_AGE_MS = 30000;
  const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

  function isAddress(address) {
    return typeof address === "string" && ADDRESS_PATTERN.test(address);
  }

  function parseUnits(value, decimals) {
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) {
      throw new Error("Décimales invalides.");
    }
    if (typeof value !== "string" || !/^(?:0|[1-9]\d*)(?:\.\d*)?$/.test(value)) {
      throw new Error("Montant invalide.");
    }
    const [whole, fraction = ""] = value.split(".");
    if (fraction.length > decimals) throw new Error("Trop de décimales.");
    const amount = BigInt(whole) * (10n ** BigInt(decimals)) +
      BigInt((fraction + "0".repeat(decimals)).slice(0, decimals) || "0");
    if (amount <= 0n) throw new Error("Le montant doit être supérieur à zéro.");
    return amount;
  }

  function validateQuote(quote, expected) {
    if (quote && ["transaction", "to", "data", "value"].some((key) =>
      Object.prototype.hasOwnProperty.call(quote, key)
    )) {
      throw new Error("Une réponse de transaction a été refusée; seul un prix indicatif est accepté.");
    }
    if (!quote || quote.status !== "indicative" || quote.quoteType !== "indicative" ||
        !EVM_CHAIN_IDS.includes(Number(expected.chainId)) ||
        !isAddress(expected.sellToken) || !isAddress(expected.buyToken) ||
        Number(quote.chainId) !== Number(expected.chainId)) {
      throw new Error("Statut indicatif ou réseau de cotation incorrect.");
    }
    if (typeof quote.source !== "string" || quote.source.trim() === "") {
      throw new Error("Source de cotation absente.");
    }
    const now = Number(expected.now ?? Date.now());
    const maxAgeMs = Number(expected.maxQuoteAgeMs ?? DEFAULT_MAX_QUOTE_AGE_MS);
    const quotedAt = typeof quote.quotedAt === "string" && ISO_TIMESTAMP_PATTERN.test(quote.quotedAt)
      ? Date.parse(quote.quotedAt)
      : NaN;
    if (!Number.isFinite(now) || !Number.isInteger(maxAgeMs) || maxAgeMs < 0 ||
        !Number.isFinite(quotedAt) || quotedAt > now + 30000 || now - quotedAt > maxAgeMs) {
      throw new Error("Cotation périmée ou horodatage invalide.");
    }
    if (quote.expiresAt != null) {
      const expiresAt = typeof quote.expiresAt === "string" && ISO_TIMESTAMP_PATTERN.test(quote.expiresAt)
        ? Date.parse(quote.expiresAt)
        : NaN;
      if (!Number.isFinite(expiresAt) || expiresAt <= now) {
        throw new Error("Cotation expirée ou date d'expiration invalide.");
      }
    }
    if (!isAddress(quote.sellToken) || quote.sellToken.toLowerCase() !== expected.sellToken.toLowerCase()) {
      throw new Error("Le token vendu ne correspond pas à la demande.");
    }
    if (!isAddress(quote.buyToken) || quote.buyToken.toLowerCase() !== expected.buyToken.toLowerCase()) {
      throw new Error("Le token acheté ne correspond pas à la demande.");
    }
    if (String(quote.sellAmount) !== String(expected.sellAmount)) {
      throw new Error("Le montant de cotation ne correspond pas à la demande.");
    }
    if (quote.liquidityAvailable !== true) throw new Error("Liquidité insuffisante ou indisponible.");
    if (quote.issues?.simulationIncomplete !== false) {
      throw new Error("La simulation de cotation est incomplète.");
    }
    if (!Array.isArray(quote.issues?.invalidSourcesPassed) || quote.issues.invalidSourcesPassed.length) {
      throw new Error("La cotation contient une source DEX invalide.");
    }
    if (!/^\d+$/.test(String(quote.buyAmount)) || BigInt(quote.buyAmount) <= 0n) {
      throw new Error("Montant reçu invalide.");
    }
    if (!/^\d+$/.test(String(quote.minBuyAmount)) || BigInt(quote.minBuyAmount) <= 0n) {
      throw new Error("Montant minimum reçu invalide.");
    }
    if (BigInt(quote.minBuyAmount) > BigInt(quote.buyAmount)) {
      throw new Error("Le minimum reçu dépasse le montant estimé.");
    }
    if (quote.estimatedPriceImpact != null &&
        (typeof quote.estimatedPriceImpact !== "number" ||
         !Number.isFinite(quote.estimatedPriceImpact) ||
         quote.estimatedPriceImpact < 0 || quote.estimatedPriceImpact >= 1)) {
      throw new Error("Impact prix incohérent.");
    }
    if (!Array.isArray(quote.route?.fills) || quote.route.fills.length === 0) {
      throw new Error("Aucune route DEX vérifiable.");
    }
    for (const fill of quote.route.fills) {
      if (!isAddress(fill.from) || !isAddress(fill.to) ||
          typeof fill.source !== "string" || fill.source.trim() === "") {
        throw new Error("La route contient une étape invalide.");
      }
    }
    const destination = expected.buyToken.toLowerCase();
    const reachable = new Set([expected.sellToken.toLowerCase()]);
    for (let pass = 0; pass < quote.route.fills.length; pass += 1) {
      for (const fill of quote.route.fills) {
        if (reachable.has(fill.from.toLowerCase())) reachable.add(fill.to.toLowerCase());
      }
    }
    if (!reachable.has(destination)) throw new Error("Les étapes ne relient pas les tokens demandés.");

    const slippageBps = Number(expected.slippageBps);
    if (!Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > MAX_SLIPPAGE_BPS) {
      throw new Error("Slippage excessif ou invalide.");
    }
    const impliedMin = BigInt(quote.buyAmount) * BigInt(10000 - slippageBps) / 10000n;
    if (BigInt(quote.minBuyAmount) < impliedMin) {
      throw new Error("Le montant minimum ne respecte pas le slippage demandé.");
    }
    return quote;
  }

  function amountOut(amountIn, reserveIn, reserveOut, feeBps) {
    const input = BigInt(amountIn);
    const inputReserve = BigInt(reserveIn);
    const outputReserve = BigInt(reserveOut);
    if (input <= 0n || inputReserve <= 0n || outputReserve <= 0n) return 0n;
    if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps >= 10000) return 0n;
    const amountInWithFee = input * BigInt(10000 - feeBps);
    return amountInWithFee * outputReserve /
      (inputReserve * 10000n + amountInWithFee);
  }

  async function readV2PoolSnapshot(options) {
    const {
      provider, ContractClass, address, expectedFactory, expectedChainId, feeBps,
      blockNumber: requestedBlock, maxBlockAgeBlocks = 1, allowEmpty = false,
    } = options;
    if (!provider || typeof ContractClass !== "function" ||
        !isAddress(address) || !isAddress(expectedFactory) ||
        !Number.isInteger(expectedChainId) || !EVM_CHAIN_IDS.includes(expectedChainId) ||
        (feeBps != null && (!Number.isInteger(feeBps) || feeBps < 0 || feeBps >= 10000)) ||
        !Number.isInteger(maxBlockAgeBlocks) || maxBlockAgeBlocks < 0) {
      throw new Error("Configuration de lecture du pool invalide.");
    }
    const network = await provider.getNetwork();
    if (Number(network.chainId) !== expectedChainId) {
      throw new Error(`Réseau RPC incorrect : attendu ${expectedChainId}, reçu ${network.chainId}.`);
    }
    const latestBlock = await provider.getBlockNumber();
    const blockNumber = requestedBlock ?? latestBlock;
    if (!Number.isInteger(blockNumber) || blockNumber < 0 ||
        blockNumber > latestBlock || latestBlock - blockNumber > maxBlockAgeBlocks) {
      throw new Error("Snapshot de pool trop ancien ou invalide.");
    }
    const [bytecode, factoryBytecode] = await Promise.all([
      provider.getCode(address, blockNumber),
      provider.getCode(expectedFactory, blockNumber),
    ]);
    if (!bytecode || bytecode === "0x") throw new Error("Aucun contrat pool déployé à cette adresse.");
    if (!factoryBytecode || factoryBytecode === "0x") throw new Error("Factory DEX absent sur ce réseau.");

    const pair = new ContractClass(address, [
      "function factory() view returns (address)",
      "function token0() view returns (address)",
      "function token1() view returns (address)",
      "function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
    ], provider);
    const [factory, token0, token1, reserves] = await Promise.all([
      pair.factory({ blockTag: blockNumber }),
      pair.token0({ blockTag: blockNumber }),
      pair.token1({ blockTag: blockNumber }),
      pair.getReserves({ blockTag: blockNumber }),
    ]);
    if (!isAddress(factory) || factory.toLowerCase() !== expectedFactory.toLowerCase()) {
      throw new Error("Le pool ne correspond pas au factory DEX attendu.");
    }
    if (!isAddress(token0) || !isAddress(token1) || token0.toLowerCase() === token1.toLowerCase()) {
      throw new Error("Paire de tokens du pool invalide.");
    }
    const [token0Code, token1Code] = await Promise.all([
      provider.getCode(token0, blockNumber),
      provider.getCode(token1, blockNumber),
    ]);
    if (!token0Code || token0Code === "0x" || !token1Code || token1Code === "0x") {
      throw new Error("Un token de la paire n'a pas de contrat déployé sur ce réseau.");
    }
    const reserve0 = BigInt((reserves.reserve0 ?? reserves[0]).toString());
    const reserve1 = BigInt((reserves.reserve1 ?? reserves[1]).toString());
    const status = reserve0 === 0n || reserve1 === 0n ? "empty" : "liquid";
    if (status === "empty" && !allowEmpty) throw new Error("Pool sans réserves utilisables.");
    return {
      id: `${expectedChainId}:${address.toLowerCase()}`,
      chainId: expectedChainId,
      address,
      factory: expectedFactory,
      token0,
      token1,
      reserve0,
      reserve1,
      feeBps,
      blockNumber,
      status,
      checkedAt: new Date().toISOString(),
    };
  }

  async function inspectV2Pool(options) {
    const {
      provider, ContractClass, factory, tokenA, tokenB, chainId, feeBps,
      protocol, blockNumber: requestedBlock, maxBlockAgeBlocks = 1,
    } = options;
    const checkedAt = new Date().toISOString();
    const result = (status, details = {}) => ({
      status,
      chainId,
      factory,
      tokenA,
      tokenB,
      protocol,
      blockNumber: details.blockNumber ?? null,
      checkedAt,
      ...details,
    });
    let observedBlockNumber = null;
    if (!provider || typeof ContractClass !== "function" || !isAddress(factory) ||
        !isAddress(tokenA) || !isAddress(tokenB) ||
        tokenA.toLowerCase() === tokenB.toLowerCase() ||
        !Number.isInteger(chainId) || !EVM_CHAIN_IDS.includes(chainId) ||
        typeof protocol !== "string" || protocol.trim() === "" ||
        (feeBps != null && (!Number.isInteger(feeBps) || feeBps < 0 || feeBps >= 10000)) ||
        !Number.isInteger(maxBlockAgeBlocks) || maxBlockAgeBlocks < 0) {
      return result("unverifiable", { reason: "Configuration de découverte de pool invalide." });
    }
    try {
      const network = await provider.getNetwork();
      if (Number(network.chainId) !== chainId) {
        return result("unverifiable", { reason: `Réseau RPC incorrect : attendu ${chainId}, reçu ${network.chainId}.` });
      }
      const latestBlock = await provider.getBlockNumber();
      const blockNumber = requestedBlock ?? latestBlock;
      observedBlockNumber = blockNumber;
      if (!Number.isInteger(blockNumber) || blockNumber < 0 ||
          blockNumber > latestBlock || latestBlock - blockNumber > maxBlockAgeBlocks) {
        return result("unverifiable", { blockNumber, reason: "Snapshot de pool trop ancien ou invalide." });
      }
      const factoryCode = await provider.getCode(factory, blockNumber);
      if (!factoryCode || factoryCode === "0x") {
        return result("unverifiable", { blockNumber, reason: "Factory DEX absente sur ce réseau." });
      }
      const factoryContract = new ContractClass(factory, [
        "function getPair(address tokenA, address tokenB) view returns (address pair)",
      ], provider);
      const pairAddress = await factoryContract.getPair(tokenA, tokenB, { blockTag: blockNumber });
      if (!isAddress(pairAddress)) {
        return result("unverifiable", { blockNumber, reason: "Adresse de pool retournée invalide." });
      }
      if (/^0x0{40}$/i.test(pairAddress)) {
        return result("nonexistent", { blockNumber, poolAddress: null, reserve0: 0n, reserve1: 0n });
      }
      if (options.expectedPoolAddress &&
          (!isAddress(options.expectedPoolAddress) ||
           pairAddress.toLowerCase() !== options.expectedPoolAddress.toLowerCase())) {
        return result("unverifiable", {
          blockNumber,
          poolAddress: pairAddress,
          reason: "Le pool retourné par la factory ne correspond pas au candidat indexé.",
        });
      }
      const pool = await readV2PoolSnapshot({
        provider,
        ContractClass,
        address: pairAddress,
        expectedFactory: factory,
        expectedChainId: chainId,
        feeBps,
        blockNumber,
        maxBlockAgeBlocks,
        allowEmpty: true,
      });
      const requestedTokens = new Set([tokenA.toLowerCase(), tokenB.toLowerCase()]);
      if (!requestedTokens.has(pool.token0.toLowerCase()) ||
          !requestedTokens.has(pool.token1.toLowerCase()) ||
          pool.token0.toLowerCase() === pool.token1.toLowerCase()) {
        return result("unverifiable", {
          blockNumber,
          poolAddress: pairAddress,
          reason: "La paire du pool ne correspond pas aux deux tokens demandés.",
        });
      }
      return result(pool.status, {
        blockNumber,
        poolAddress: pairAddress,
        token0: pool.token0,
        token1: pool.token1,
        reserve0: pool.reserve0,
        reserve1: pool.reserve1,
        feeBps,
      });
    } catch (error) {
      return result("unverifiable", {
        blockNumber: observedBlockNumber,
        reason: error instanceof Error ? error.message : "Erreur RPC inconnue.",
      });
    }
  }

  async function inspectV3Pool(options) {
    const {
      provider, ContractClass, factory, poolAddress, tokenA, tokenB, chainId,
      fee, protocol, blockNumber: requestedBlock, maxBlockAgeBlocks = 1,
    } = options;
    const checkedAt = new Date().toISOString();
    const result = (status, details = {}) => ({
      status,
      chainId,
      factory,
      tokenA,
      tokenB,
      protocol,
      blockNumber: details.blockNumber ?? null,
      checkedAt,
      ...details,
    });
    let observedBlockNumber = null;
    if (!provider || typeof ContractClass !== "function" ||
        !isAddress(factory) || !isAddress(poolAddress) ||
        !isAddress(tokenA) || !isAddress(tokenB) ||
        tokenA.toLowerCase() === tokenB.toLowerCase() ||
        !Number.isInteger(chainId) || !EVM_CHAIN_IDS.includes(chainId) ||
        !Number.isInteger(fee) || fee < 0 || fee >= 1000000 ||
        typeof protocol !== "string" || protocol.trim() === "" ||
        !Number.isInteger(maxBlockAgeBlocks) || maxBlockAgeBlocks < 0) {
      return result("unverifiable", { reason: "Configuration de lecture du pool V3 invalide." });
    }
    try {
      const network = await provider.getNetwork();
      if (Number(network.chainId) !== chainId) {
        return result("unverifiable", { reason: `Réseau RPC incorrect : attendu ${chainId}, reçu ${network.chainId}.` });
      }
      const latestBlock = await provider.getBlockNumber();
      const blockNumber = requestedBlock ?? latestBlock;
      observedBlockNumber = blockNumber;
      if (!Number.isInteger(blockNumber) || blockNumber < 0 ||
          blockNumber > latestBlock || latestBlock - blockNumber > maxBlockAgeBlocks) {
        return result("unverifiable", { blockNumber, reason: "Snapshot de pool trop ancien ou invalide." });
      }
      const [poolCode, factoryCode] = await Promise.all([
        provider.getCode(poolAddress, blockNumber),
        provider.getCode(factory, blockNumber),
      ]);
      if (!poolCode || poolCode === "0x") {
        return result("unverifiable", { blockNumber, reason: "Aucun contrat pool déployé à cette adresse." });
      }
      if (!factoryCode || factoryCode === "0x") {
        return result("unverifiable", { blockNumber, reason: "Factory DEX absente sur ce réseau." });
      }
      const pool = new ContractClass(poolAddress, [
        "function factory() view returns (address)",
        "function token0() view returns (address)",
        "function token1() view returns (address)",
        "function fee() view returns (uint24)",
        "function liquidity() view returns (uint128)",
      ], provider);
      const [reportedFactory, token0, token1, reportedFee, liquidity] = await Promise.all([
        pool.factory({ blockTag: blockNumber }),
        pool.token0({ blockTag: blockNumber }),
        pool.token1({ blockTag: blockNumber }),
        pool.fee({ blockTag: blockNumber }),
        pool.liquidity({ blockTag: blockNumber }),
      ]);
      if (!isAddress(reportedFactory) || reportedFactory.toLowerCase() !== factory.toLowerCase()) {
        return result("unverifiable", { blockNumber, reason: "Le pool ne correspond pas au factory DEX attendu." });
      }
      const requestedTokens = new Set([tokenA.toLowerCase(), tokenB.toLowerCase()]);
      if (!isAddress(token0) || !isAddress(token1) ||
          !requestedTokens.has(token0.toLowerCase()) ||
          !requestedTokens.has(token1.toLowerCase()) ||
          token0.toLowerCase() === token1.toLowerCase()) {
        return result("unverifiable", { blockNumber, reason: "La paire du pool ne correspond pas aux deux tokens demandés." });
      }
      if (Number(reportedFee) !== fee) {
        return result("unverifiable", { blockNumber, reason: "Le niveau de frais du pool ne correspond pas au candidat." });
      }
      const [token0Code, token1Code] = await Promise.all([
        provider.getCode(token0, blockNumber),
        provider.getCode(token1, blockNumber),
      ]);
      if (!token0Code || token0Code === "0x" || !token1Code || token1Code === "0x") {
        return result("unverifiable", { blockNumber, reason: "Un token de la paire n'a pas de contrat déployé sur ce réseau." });
      }
      const factoryContract = new ContractClass(factory, [
        "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address pool)",
      ], provider);
      const factoryPool = await factoryContract.getPool(tokenA, tokenB, fee, { blockTag: blockNumber });
      if (!isAddress(factoryPool) || factoryPool.toLowerCase() !== poolAddress.toLowerCase()) {
        return result("unverifiable", {
          blockNumber,
          reason: "La factory ne confirme pas l'adresse de pool candidate.",
        });
      }
      const erc20 = new ContractClass(token0, [
        "function balanceOf(address account) view returns (uint256)",
      ], provider);
      const erc20Other = new ContractClass(token1, [
        "function balanceOf(address account) view returns (uint256)",
      ], provider);
      const [balance0, balance1] = await Promise.all([
        erc20.balanceOf(poolAddress, { blockTag: blockNumber }),
        erc20Other.balanceOf(poolAddress, { blockTag: blockNumber }),
      ]);
      const activeLiquidity = BigInt(liquidity.toString());
      return result(activeLiquidity === 0n ? "empty" : "liquid", {
        blockNumber,
        poolAddress,
        token0,
        token1,
        fee,
        activeLiquidity,
        balance0: BigInt(balance0.toString()),
        balance1: BigInt(balance1.toString()),
      });
    } catch (error) {
      return result("unverifiable", {
        blockNumber: observedBlockNumber,
        reason: error instanceof Error ? error.message : "Erreur RPC inconnue.",
      });
    }
  }

  function findRoutes(options) {
    const { pools, fromToken, toToken, amountIn, chainId, blockNumber } = options;
    const maxHops = options.maxHops ?? 3;
    const maxPriceImpactBps = options.maxPriceImpactBps ?? DEFAULT_MAX_PRICE_IMPACT_BPS;
    if (!isAddress(fromToken) || !isAddress(toToken) || !Array.isArray(pools) ||
        !Number.isInteger(chainId) || !EVM_CHAIN_IDS.includes(chainId) ||
        !Number.isInteger(blockNumber) || blockNumber < 0) {
      throw new Error("Tokens ou pools invalides.");
    }
    const start = fromToken.toLowerCase();
    const target = toToken.toLowerCase();
    const inputAmount = BigInt(amountIn);
    if (inputAmount <= 0n || !Number.isInteger(maxHops) || maxHops < 1 || maxHops > 5) {
      throw new Error("Paramètres de recherche de route invalides.");
    }
    if (!Number.isInteger(maxPriceImpactBps) || maxPriceImpactBps < 0 || maxPriceImpactBps >= 10000) {
      throw new Error("Seuil d'impact prix invalide.");
    }
    const poolIds = new Set();
    for (const pool of pools) {
      if (!pool || typeof pool.id !== "string" || pool.id === "" ||
          poolIds.has(pool.id) || !isAddress(pool.token0) || !isAddress(pool.token1) ||
          Number(pool.chainId) !== chainId ||
          pool.blockNumber !== blockNumber ||
          pool.token0.toLowerCase() === pool.token1.toLowerCase() ||
          !Number.isInteger(pool.feeBps) || pool.feeBps < 0 || pool.feeBps >= 10000) {
        throw new Error("Données de pool invalides.");
      }
      poolIds.add(pool.id);
      try {
        if (BigInt(pool.reserve0) < 0n || BigInt(pool.reserve1) < 0n) {
          throw new Error("Réserve négative.");
        }
      } catch {
        throw new Error("Réserves de pool invalides.");
      }
    }
    if (start === target) return [];

    const routes = [];
    function search(token, currentAmount, idealAmount, path, usedPools) {
      if (path.length > maxHops) return;
      if (token === target) {
        if (idealAmount <= 0n) return;
        const impactBps = Number((idealAmount - currentAmount) * 10000n / idealAmount);
        if (impactBps <= maxPriceImpactBps && currentAmount > 0n) {
          routes.push({
            path: path.map((step) => step.nextToken),
            pools: path.map((step) => step.pool),
            amountOut: currentAmount,
            priceImpactBps: impactBps,
            hops: path.length,
            feesBps: path.reduce((total, step) => total + step.feeBps, 0),
          });
        }
        return;
      }

      for (const pool of pools) {
        if (usedPools.has(pool.id)) continue;
        const token0 = String(pool.token0).toLowerCase();
        const token1 = String(pool.token1).toLowerCase();
        let nextToken;
        let reserveIn;
        let reserveOut;
        if (token === token0) {
          nextToken = token1;
          reserveIn = pool.reserve0;
          reserveOut = pool.reserve1;
        } else if (token === token1) {
          nextToken = token0;
          reserveIn = pool.reserve1;
          reserveOut = pool.reserve0;
        } else {
          continue;
        }
        if (BigInt(reserveIn) <= 0n || BigInt(reserveOut) <= 0n) continue;

        const feeBps = pool.feeBps;
        const output = amountOut(currentAmount, reserveIn, reserveOut, feeBps);
        const idealOutput = idealAmount * BigInt(reserveOut) *
          BigInt(10000 - feeBps) / BigInt(reserveIn) / 10000n;
        if (output <= 0n || idealOutput <= 0n) continue;
        const nextUsed = new Set(usedPools);
        nextUsed.add(pool.id);
        search(
          nextToken,
          output,
          idealOutput,
          [...path, { pool: pool.id, nextToken, feeBps }],
          nextUsed
        );
      }
    }

    search(start, inputAmount, inputAmount, [], new Set());
    return routes.sort((a, b) => a.amountOut === b.amountOut ? 0 : a.amountOut > b.amountOut ? -1 : 1);
  }

  function formatUnits(amount, decimals) {
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) {
      throw new Error("Décimales invalides.");
    }
    const value = BigInt(amount);
    if (value < 0n) throw new Error("Montant négatif invalide.");
    const scale = 10n ** BigInt(decimals);
    const whole = value / scale;
    const fraction = (value % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
    return fraction ? `${whole}.${fraction}` : whole.toString();
  }

  function calculateUnitPrice(amountIn, amountOut, fromDecimals, toDecimals) {
    if (!Number.isInteger(fromDecimals) || fromDecimals < 0 || fromDecimals > 255 ||
        !Number.isInteger(toDecimals) || toDecimals < 0 || toDecimals > 255) {
      throw new Error("Décimales invalides.");
    }
    const input = BigInt(amountIn);
    const output = BigInt(amountOut);
    if (input <= 0n || output <= 0n) throw new Error("Montants de cotation invalides.");
    const priceScale = 10n ** 18n;
    const priceNumerator = output * (10n ** BigInt(fromDecimals)) * priceScale;
    const priceDenominator = input * (10n ** BigInt(toDecimals));
    const scaledPrice = priceNumerator / priceDenominator;
    if (scaledPrice === 0n) return "<0.000000000000000001";
    const whole = scaledPrice / priceScale;
    const fraction = (scaledPrice % priceScale).toString().padStart(18, "0").replace(/0+$/, "");
    return fraction ? `${whole}.${fraction}` : whole.toString();
  }

  function calculateRouteQuote(options) {
    const { amountIn, fromDecimals, toDecimals } = options;
    if (!Number.isInteger(fromDecimals) || fromDecimals < 0 || fromDecimals > 255 ||
        !Number.isInteger(toDecimals) || toDecimals < 0 || toDecimals > 255) {
      throw new Error("Décimales invalides.");
    }
    const routes = findRoutes(options);
    const route = routes[0];
    if (!route) return { available: false, reason: "Aucune route avec liquidité suffisante." };
    const input = BigInt(amountIn);
    return {
      available: true,
      amountIn: input,
      amountOut: route.amountOut,
      estimatedAmountOut: formatUnits(route.amountOut, toDecimals),
      estimatedPrice: calculateUnitPrice(input, route.amountOut, fromDecimals, toDecimals),
      priceImpactBps: route.priceImpactBps,
      route,
    };
  }

  function createQuoteClient(options = {}) {
    const endpoint = options.endpoint;
    const fetchImpl = options.fetchImpl || (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    const configuredChainIds = options.supportedChainIds ?? DEFAULT_QUOTE_CHAIN_IDS;
    if (!Array.isArray(configuredChainIds) ||
        configuredChainIds.some((chainId) => !Number.isInteger(Number(chainId)) ||
          !EVM_CHAIN_IDS.includes(Number(chainId)))) {
      throw new Error("Liste de réseaux du fournisseur de cotation invalide.");
    }
    const supportedChainIds = [...new Set(configuredChainIds.map(Number))];
    if (!endpoint || !fetchImpl) {
      return {
        configured: false,
        supportedChainIds: Object.freeze([]),
        async getQuote() {
          throw new Error("Service de cotation non configuré (proxy sécurisé requis).");
        },
      };
    }

    return {
      configured: true,
      supportedChainIds: Object.freeze([...supportedChainIds]),
      async getQuote(request) {
        if (!Number.isInteger(Number(request.chainId)) ||
            !supportedChainIds.includes(Number(request.chainId))) {
          throw new Error("Réseau non pris en charge par la source de cotation configurée.");
        }
        if (!isAddress(request.sellToken) || !isAddress(request.buyToken) ||
            request.sellToken.toLowerCase() === request.buyToken.toLowerCase()) {
          throw new Error("Paire de tokens invalide.");
        }
        if (!/^\d+$/.test(String(request.sellAmount)) || BigInt(request.sellAmount) <= 0n) {
          throw new Error("Montant de cotation invalide.");
        }
        if (!Number.isInteger(Number(request.slippageBps)) ||
            Number(request.slippageBps) < 0 || Number(request.slippageBps) > MAX_SLIPPAGE_BPS) {
          throw new Error("Slippage excessif ou invalide.");
        }
        if (request.taker && !isAddress(request.taker)) throw new Error("Adresse portefeuille invalide.");

        const url = new URL(endpoint, globalThis.location?.origin || "http://localhost");
        if (url.protocol !== "https:" &&
            !(url.hostname === "localhost" && url.protocol === "http:")) {
          throw new Error("Le proxy de cotation doit utiliser HTTPS.");
        }
        url.search = new URLSearchParams({
          chainId: String(request.chainId),
          sellToken: request.sellToken,
          buyToken: request.buyToken,
          sellAmount: String(request.sellAmount),
          slippageBps: String(request.slippageBps),
          ...(request.taker ? { taker: request.taker } : {}),
        }).toString();
        const response = await fetchImpl(url.toString(), { method: "GET", headers: { Accept: "application/json" } });
        const body = await response.json();
        if (body?.status === "unavailable") {
          throw new Error(body.error || "Cotation indisponible pour ce réseau ou cette paire.");
        }
        if (!response.ok) {
          const detail = body?.error || "Service de cotation indisponible.";
          throw new Error(`${detail} (HTTP ${response.status}).`);
        }
        return body;
      },
    };
  }

  function validateTransactionPayload() {
    throw new Error("Les transactions, signatures et approbations sont désactivées dans cette version.");
  }

  return Object.freeze({
    MAX_SLIPPAGE_BPS,
    EVM_CHAIN_IDS,
    DEFAULT_QUOTE_CHAIN_IDS,
    DEFAULT_MAX_QUOTE_AGE_MS,
    parseUnits,
    formatUnits,
    calculateUnitPrice,
    amountOut,
    readV2PoolSnapshot,
    inspectV2Pool,
    inspectV3Pool,
    findRoutes,
    calculateRouteQuote,
    validateQuote,
    createQuoteClient,
    validateTransactionPayload,
  });
});
