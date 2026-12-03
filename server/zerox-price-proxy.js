"use strict";

const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const SUPPORTED_CHAIN_IDS = new Set([56, 8453, 137, 10, 42161]);
const MAX_SLIPPAGE_BPS = 500;
const UINT256_MAX = (1n << 256n) - 1n;
const ZEROX_PRICE_ENDPOINT = "https://api.0x.org/swap/allowance-holder/price";

function isPositiveUint256(value) {
  return typeof value === "string" && /^[1-9]\d*$/.test(value) &&
    value.length <= 78 && BigInt(value) <= UINT256_MAX;
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function createZeroXPriceHandler(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const getApiKey = options.getApiKey || (() => process.env.ZEROX_API_KEY);
  const now = options.now || (() => new Date());

  return async function handleZeroXPriceRequest(request) {
    if (request.method !== "GET") {
      return jsonResponse(405, { error: "Seules les requêtes GET sont acceptées." });
    }
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        if (new URL(origin).origin !== new URL(request.url).origin) {
          return jsonResponse(403, { error: "Origine de requête interdite." });
        }
      } catch {
        return jsonResponse(403, { error: "Origine de requête invalide." });
      }
    }

    const apiKey = getApiKey();
    if (typeof apiKey !== "string" || apiKey.trim() === "") {
      return jsonResponse(503, { error: "Source de cotation non configurée côté serveur." });
    }
    if (typeof fetchImpl !== "function") {
      return jsonResponse(503, { error: "Client réseau serveur indisponible." });
    }

    const params = new URL(request.url).searchParams;
    const chainIdText = params.get("chainId");
    const chainId = /^\d+$/.test(chainIdText || "") ? Number(chainIdText) : NaN;
    const sellToken = params.get("sellToken");
    const buyToken = params.get("buyToken");
    const sellAmount = params.get("sellAmount");
    const slippageText = params.get("slippageBps");
    const slippageBps = /^\d+$/.test(slippageText || "") ? Number(slippageText) : NaN;
    const taker = params.get("taker");
    if (!Number.isInteger(chainId) || !SUPPORTED_CHAIN_IDS.has(chainId)) {
      return jsonResponse(400, { error: "Réseau non pris en charge par 0x." });
    }
    if (!ADDRESS_PATTERN.test(sellToken || "") || !ADDRESS_PATTERN.test(buyToken || "") ||
        sellToken.toLowerCase() === buyToken.toLowerCase() ||
        !isPositiveUint256(sellAmount) ||
        !Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > MAX_SLIPPAGE_BPS ||
        (taker != null && !ADDRESS_PATTERN.test(taker))) {
      return jsonResponse(400, { error: "Paramètres de cotation invalides." });
    }

    const upstreamUrl = new URL(ZEROX_PRICE_ENDPOINT);
    upstreamUrl.search = new URLSearchParams({
      chainId: String(chainId),
      sellToken,
      buyToken,
      sellAmount,
      slippageBps: String(slippageBps),
      ...(taker ? { taker } : {}),
    }).toString();

    let upstreamResponse;
    try {
      upstreamResponse = await fetchImpl(upstreamUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "0x-api-key": apiKey,
          "0x-version": "v2",
        },
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      return jsonResponse(502, { error: "La source 0x est momentanément indisponible." });
    }
    if (!upstreamResponse.ok) {
      return jsonResponse(502, { error: `La source 0x a répondu HTTP ${upstreamResponse.status}.` });
    }

    let quote;
    try {
      quote = await upstreamResponse.json();
    } catch {
      return jsonResponse(502, { error: "La réponse 0x n'est pas un JSON valide." });
    }
    const fills = quote?.route?.fills;
    if ((quote?.chainId != null && Number(quote.chainId) !== chainId) ||
        (quote?.sellToken != null &&
          String(quote.sellToken).toLowerCase() !== sellToken.toLowerCase()) ||
        (quote?.buyToken != null &&
          String(quote.buyToken).toLowerCase() !== buyToken.toLowerCase()) ||
        String(quote?.sellAmount) !== sellAmount ||
        !isPositiveUint256(String(quote?.buyAmount)) ||
        !Array.isArray(fills) || fills.length === 0 ||
        quote?.issues?.simulationIncomplete !== false ||
        !Array.isArray(quote?.issues?.invalidSourcesPassed) ||
        quote.issues.invalidSourcesPassed.length > 0 ||
        fills.length > 50 ||
        fills.some((fill) => !ADDRESS_PATTERN.test(fill?.from || "") ||
          !ADDRESS_PATTERN.test(fill?.to || "") ||
          typeof fill?.source !== "string" || fill.source.trim() === "")) {
      return jsonResponse(502, { error: "0x n'a pas retourné de route indicative complète et valide." });
    }

    const buyAmount = BigInt(quote.buyAmount);
    const minBuyAmount = buyAmount * BigInt(10000 - slippageBps) / 10000n;
    if (minBuyAmount <= 0n) {
      return jsonResponse(502, { error: "Le montant minimum estimé est trop faible pour cette tolérance." });
    }
    const response = {
      chainId,
      sellToken,
      buyToken,
      sellAmount,
      buyAmount: buyAmount.toString(),
      minBuyAmount: minBuyAmount.toString(),
      source: "0x Swap API v2",
      quotedAt: now().toISOString(),
      liquidityAvailable: true,
      issues: {
        simulationIncomplete: false,
        invalidSourcesPassed: [],
      },
      route: {
        fills: fills.map(({ from, to, source }) => ({ from, to, source })),
      },
    };
    if (typeof quote.estimatedPriceImpact === "number" &&
        Number.isFinite(quote.estimatedPriceImpact) &&
        quote.estimatedPriceImpact >= 0 && quote.estimatedPriceImpact < 1) {
      response.estimatedPriceImpact = quote.estimatedPriceImpact;
    }
    if (quote.fees?.zeroExFee &&
        ADDRESS_PATTERN.test(quote.fees.zeroExFee.token || "") &&
        isPositiveUint256(String(quote.fees.zeroExFee.amount))) {
      response.fees = {
        zeroExFee: {
          token: quote.fees.zeroExFee.token,
          amount: String(quote.fees.zeroExFee.amount),
        },
      };
    }
    if (isPositiveUint256(String(quote.gas))) response.gas = String(quote.gas);
    if (isPositiveUint256(String(quote.gasPrice))) response.gasPrice = String(quote.gasPrice);
    return jsonResponse(200, response);
  };
}

module.exports = {
  SUPPORTED_CHAIN_IDS: Object.freeze([...SUPPORTED_CHAIN_IDS]),
  createZeroXPriceHandler,
};
