"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");

test("swap control is disabled and frontend has no signing, approval, or transaction send path", () => {
  assert.match(html, /id="btnExecuteSwap"[^>]*disabled/);
  assert.match(html, /EegoSwapEngine\.validateTransactionPayload\(\)/);
  assert.doesNotMatch(html, /\.sendTransaction\s*\(/);
  assert.doesNotMatch(html, /\.approve\s*\(/);
  assert.doesNotMatch(html, /\.getSigner\s*\(/);
  assert.doesNotMatch(html, /eth_sendTransaction|personal_sign|eth_signTypedData/);
  assert.doesNotMatch(html, /0x-api-key/i);
  assert.doesNotMatch(html, /ZEROX_API_KEY\s*[:=]\s*["'][^"']+/);
});

test("the UI renders non-selectable contract references and reports read-only verification", () => {
  assert.match(html, /EegoTokenCatalog\.CONTRACT_REFERENCES\.map/);
  assert.match(html, /contractVerificationResults/);
  assert.match(html, /Origine de déploiement:/);
  assert.match(html, /ne prouve ni leur origine Thirdweb, ni leur propriété, ni leur liquidité/);
});

test("the UI exposes quote freshness and all inventoried networks without enabling swap execution", () => {
  assert.match(html, /id="chainSelector"/);
  assert.match(html, /id="estimatedPriceDisplay"/);
  assert.match(html, /id="quoteSourceTimeDisplay"/);
  assert.match(html, /Object\.values\(EegoTokenCatalog\.CHAINS\)/);
  assert.match(html, /quoteClient\.supportedChainIds\.includes/);
  assert.match(html, /btn\.disabled = true/);
  assert.doesNotMatch(html, /btn\.disabled\s*=\s*false/);
  assert.match(html, /Cotation indisponible pour ce réseau ou cette paire\./);
  assert.match(html, /Indicative · \$\{quote\.source\}/);
});

test("the token catalogue distinguishes live pool verification, quote availability, and provider readiness", () => {
  assert.match(html, /EegoTokenCatalog\.POOL_CANDIDATES/);
  assert.match(html, /verifyCatalogPools/);
  assert.match(html, /Route et liquidité exploitable non confirmées/);
  assert.match(html, /Cotation indisponible/);
  assert.match(html, /DEFAULT_QUOTE_CHAIN_IDS/);
  assert.match(html, /ZEROX_API_KEY non configuré/);
  assert.doesNotMatch(html, /ZEROX_API_KEY\s*[:=]\s*["'][^"']+/);
});

test("inline scripts parse and the layout retains responsive breakpoints", () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attributes, body]) => !/\bsrc\s*=/.test(attributes) && body.trim());
  assert.ok(scripts.length > 0);
  for (const [, , body] of scripts) assert.doesNotThrow(() => new vm.Script(body));
  assert.match(html, /sm:grid-cols-/);
  assert.match(html, /max-w-2xl/);
});
