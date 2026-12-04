"use strict";

const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const SUPPORTED_CHAIN_IDS = new Set([8453, 137, 56, 10, 42161]);
const MAX_SLIPPAGE_BPS = 500;
const MAX_QUERY_LENGTH = 2048;
const MAX_UPSTREAM_RESPONSE_BYTES = 65536;
const UINT256_MAX = (1n << 256n) - 1n;
const ZEROX_PRICE_ENDPOINT = "https://api.0x.org/swap/allowance-holder/price";
const ALLOWED_QUERY_PARAMS = new Set([
  "chainId", "sellToken", "buyToken", "sellAmount", "slippageBps", "taker",
]);
function isPositiveUint256(value) {
  return typeof value === "string" && /^[1-9]\d*$/.test(value) &&
    value.length <= 78 && BigInt(value) <= UINT256_MAX;
}

function jsonResponse(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function getAllowedOrigins(value) {
  if (Array.isArray(value)) return new Set(value);
  if (typeof value !== "string") return new Set();
  return new Set(value.split(",").map((origin) => origin.trim()).filter(Boolean));
}

async function readBoundedBody(response, maxBytes) {
  const reader = response.body?.getReader();
  if (!reader) {
    const body = await response.text();
    if (new TextEncoder().encode(body).byteLength > maxBytes) {
      const error = new Error("Upstream response exceeds size limit.");
      error.code = "UPSTREAM_RESPONSE_TOO_LARGE";
      throw error;
    }
    return body;
  }

  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      const error = new Error("Upstream response exceeds size limit.");
      error.code = "UPSTREAM_RESPONSE_TOO_LARGE";
      throw error;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function createZeroXPriceHandler(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const getApiKey = options.getApiKey || (() => "");
  const rateLimiter = options.rateLimiter;
  const now = options.now || (() => new Date());
  const timeoutMs = options.timeoutMs ?? 8000;

  return async function handleZeroXPriceRequest(request) {
    const requestUrl = new URL(request.url);
    if (requestUrl.pathname !== "/api/swap/price") {
      return jsonResponse(404, { error: "Endpoint introuvable." });
    }

    const allowedOrigins = getAllowedOrigins(options.allowedOrigins);
    const origin = request.headers.get("origin");
    if (!origin) {
      return jsonResponse(403, { error: "En-tête Origin requis." });
    }
    let normalizedOrigin;
    try {
      normalizedOrigin = new URL(origin).origin;
    } catch {
      return jsonResponse(403, { error: "Origine de requête interdite." });
    }
    if (!allowedOrigins.has(normalizedOrigin) || normalizedOrigin !== origin) {
      return jsonResponse(403, { error: "Origine de requête interdite." });
    }
    const corsHeaders = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept",
      "Access-Control-Max-Age": "600",
      Vary: "Origin",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== "GET") {
      return jsonResponse(405, { error: "Seules les requêtes GET sont acceptées." }, corsHeaders);
    }

    if (!rateLimiter || typeof rateLimiter.limit !== "function") {
      return jsonResponse(503, { error: "Limitation de débit non configurée côté serveur." }, corsHeaders);
    }
    try {
      const { success } = await rateLimiter.limit({
        key: request.headers.get("cf-connecting-ip") || "unknown",
      });
      if (!success) {
        return jsonResponse(429, { error: "Limite de requêtes atteinte. Réessayez plus tard." }, {
          ...corsHeaders,
          "Retry-After": "60",
        });
      }
    } catch {
      return jsonResponse(503, { error: "Limitation de débit indisponible côté serveur." }, corsHeaders);
    }

    const apiKey = getApiKey();
    if (typeof apiKey !== "string" || apiKey.trim() === "") {
      return jsonResponse(503, { error: "Source de cotation non configurée côté serveur." }, corsHeaders);
    }
    if (typeof fetchImpl !== "function") {
      return jsonResponse(503, { error: "Client réseau serveur indisponible." }, corsHeaders);
    }
    if (requestUrl.search.length > MAX_QUERY_LENGTH) {
      return jsonResponse(400, { error: "Paramètres de cotation trop longs." }, corsHeaders);
    }

    const params = requestUrl.searchParams;
    if ([...params.keys()].some((key) => !ALLOWED_QUERY_PARAMS.has(key)) ||
        [...ALLOWED_QUERY_PARAMS].some((key) => params.getAll(key).length > 1)) {
      return jsonResponse(400, { error: "Paramètres de cotation invalides." }, corsHeaders);
    }
    const chainIdText = params.get("chainId");
    const chainId = /^(?:0|[1-9]\d*)$/.test(chainIdText || "") ? Number(chainIdText) : NaN;
    const sellToken = params.get("sellToken");
    const buyToken = params.get("buyToken");
    const sellAmount = params.get("sellAmount");
    const slippageText = params.get("slippageBps");
    const slippageBps = /^(?:0|[1-9]\d*)$/.test(slippageText || "") ? Number(slippageText) : NaN;
    const taker = params.get("taker");
    if (!Number.isSafeInteger(chainId) || !SUPPORTED_CHAIN_IDS.has(chainId)) {
      return jsonResponse(400, { error: "Réseau non pris en charge par 0x." }, corsHeaders);
    }
    if (!ADDRESS_PATTERN.test(sellToken || "") || !ADDRESS_PATTERN.test(buyToken || "") ||
        sellToken.toLowerCase() === buyToken.toLowerCase() ||
        !isPositiveUint256(sellAmount) ||
        !Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > MAX_SLIPPAGE_BPS ||
        (taker != null && !ADDRESS_PATTERN.test(taker))) {
      return jsonResponse(400, { error: "Paramètres de cotation invalides." }, corsHeaders);
    }

    const upstreamUrl = new URL(ZEROX_PRICE_ENDPOINT);
    upstreamUrl.search = new URLSearchParams({
      chainId: String(chainId),
      sellToken,
      buyToken,
      sellAmount,
      slippagePpm: String(slippageBps * 100),
      ...(taker ? { taker } : {}),
    }).toString();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    let upstreamResponse;
    let upstreamBody;
    try {
      upstreamResponse = await fetchImpl(upstreamUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "0x-api-key": apiKey,
          "0x-version": "v2",
        },
        signal: controller.signal,
      });
      if (upstreamResponse.ok) {
        const contentLength = Number(upstreamResponse.headers.get("content-length"));
        if (Number.isFinite(contentLength) && contentLength > MAX_UPSTREAM_RESPONSE_BYTES) {
          return jsonResponse(502, { error: "Réponse 0x trop volumineuse." }, corsHeaders);
        }
        upstreamBody = await readBoundedBody(upstreamResponse, MAX_UPSTREAM_RESPONSE_BYTES);
      }
    } catch (error) {
      if (error?.code === "UPSTREAM_RESPONSE_TOO_LARGE") {
        return jsonResponse(502, { error: "Réponse 0x trop volumineuse." }, corsHeaders);
      }
      const timedOut = controller.signal.aborted || error?.name === "TimeoutError";
      return jsonResponse(timedOut ? 504 : 502, {
        error: timedOut
          ? "Délai dépassé lors de la demande à la source 0x."
          : "La source 0x est momentanément indisponible.",
      }, corsHeaders);
    } finally {
      clearTimeout(timeoutId);
    }
    if (!upstreamResponse.ok) {
      if (upstreamResponse.status === 400 || upstreamResponse.status === 422) {
        return jsonResponse(422, {
          status: "unavailable",
          error: "Cotation indisponible pour ce réseau ou cette paire.",
          upstreamStatus: upstreamResponse.status,
          source: "0x Swap API v2",
          quotedAt: now().toISOString(),
        }, corsHeaders);
      }
      return jsonResponse(502, {
        error: `La source 0x a répondu HTTP ${upstreamResponse.status}.`,
      }, corsHeaders);
    }
    let quote;
    try {
      quote = JSON.parse(upstreamBody);
    } catch {
      return jsonResponse(502, { error: "La réponse 0x n'est pas un JSON valide." }, corsHeaders);
    }
    if (!quote || typeof quote !== "object" || Array.isArray(quote)) {
      return jsonResponse(502, { error: "Réponse 0x invalide." }, corsHeaders);
    }
    if (quote.liquidityAvailable === false) {
      return jsonResponse(200, {
        status: "unavailable",
        error: "Cotation indisponible pour ce réseau ou cette paire.",
        chainId,
        sellToken,
        buyToken,
        source: "0x Swap API v2",
        quotedAt: now().toISOString(),
      }, corsHeaders);
    }

    const fills = quote.route?.fills;
    if ((quote.chainId != null && Number(quote.chainId) !== chainId) ||
        (quote.sellToken != null &&
          String(quote.sellToken).toLowerCase() !== sellToken.toLowerCase()) ||
        (quote.buyToken != null &&
          String(quote.buyToken).toLowerCase() !== buyToken.toLowerCase()) ||
        String(quote.sellAmount) !== sellAmount ||
        !isPositiveUint256(String(quote.buyAmount)) ||
        !isPositiveUint256(String(quote.minBuyAmount)) ||
        BigInt(quote.minBuyAmount) > BigInt(quote.buyAmount) ||
        quote.liquidityAvailable !== true ||
        quote.issues?.simulationIncomplete !== false ||
        !Array.isArray(quote.issues?.invalidSourcesPassed) ||
        quote.issues.invalidSourcesPassed.length > 0 ||
        !Array.isArray(fills) || fills.length === 0 || fills.length > 50 ||
        fills.some((fill) => !ADDRESS_PATTERN.test(fill?.from || "") ||
          !ADDRESS_PATTERN.test(fill?.to || "") ||
          typeof fill?.source !== "string" || fill.source.trim() === "" ||
          (fill.proportionBps != null && !/^(?:0|[1-9]\d*)$/.test(String(fill.proportionBps))))) {
      return jsonResponse(502, { error: "0x n'a pas retourné de route indicative complète et valide." }, corsHeaders);
    }

    const response = {
      status: "indicative",
      quoteType: "indicative",
      chainId,
      sellToken,
      buyToken,
      sellAmount,
      buyAmount: String(quote.buyAmount),
      minBuyAmount: String(quote.minBuyAmount),
      source: "0x Swap API v2",
      quotedAt: now().toISOString(),
      liquidityAvailable: true,
      issues: {
        simulationIncomplete: false,
        invalidSourcesPassed: [],
      },
      route: {
        fills: fills.map(({ from, to, source, proportionBps }) => ({
          from,
          to,
          source,
          ...(proportionBps != null ? { proportionBps: String(proportionBps) } : {}),
        })),
      },
    };
    if (typeof quote.estimatedPriceImpact === "number" &&
        Number.isFinite(quote.estimatedPriceImpact) &&
        quote.estimatedPriceImpact >= 0 && quote.estimatedPriceImpact < 1) {
      response.estimatedPriceImpact = quote.estimatedPriceImpact;
    }
    return jsonResponse(200, response, corsHeaders);
  };
}

const worker = {
  fetch(request, env) {
    return createZeroXPriceHandler({
      getApiKey: () => env.ZEROX_API_KEY,
      rateLimiter: env.RATE_LIMITER,
      allowedOrigins: env.ALLOWED_ORIGINS,
    })(request);
  },
};

module.exports = {
  SUPPORTED_CHAIN_IDS: Object.freeze([...SUPPORTED_CHAIN_IDS]),
  createZeroXPriceHandler,
  fetch: worker.fetch,
};
