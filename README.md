# EEGO Swap

EEGO Swap remains a static, single-page application. The contract catalogue and quote logic are standalone browser modules in `src/`; the page continues to use ethers.js v5 from its existing CDN. A Cloudflare Worker 0x price proxy is prepared but not configured with a secret or deployed. No API key, Cloudflare deployment workflow, approval, signature, or transaction was added.

## What is currently implemented

- One address catalogue for seven distinct user-inventoried ERC-20 contracts on six EVM networks. The three same-chain duplicate inventory entries remain aliases/references and do not create duplicate selector options.
- Read-only RPC checks for the declared chain ID, deployed bytecode, and ERC-20 `name`, `symbol`, and `decimals`.
- Catalogue/on-chain metadata differences are reported without changing either value. All six inventoried networks can be inspected read-only; manually entered tokens remain external and untrusted by default.
- A read-only constant-product route calculator supports direct and multi-hop routes when actual, same-block pool reserves are supplied. It accounts for token decimals, estimates output and unit price, and rejects routes above the configured 10% price-impact threshold.
- V2 and V3 pool inspectors distinguish `nonexistent`, `empty`, `liquid`, and `unverifiable` results. They verify the network, pool/factory mapping, token pair and current reserves or active liquidity at a fresh block. `POOL_CANDIDATES` contains only indexer-discovered candidates; the UI rechecks the three listed candidates against their on-chain factories on load.
- Quote validation checks token addresses, chain, amount, route continuity, minimum output, any provider-reported price impact, source, timestamp, expiry (30-second maximum age by default), and slippage (maximum 5%). The quote client defaults to 0x's documented Base, Polygon, BNB Smart Chain, Optimism, and Arbitrum One support.
- Transaction, approval, signature, and swap execution are disabled. The UI displays no made-up quote, market price, pool depth, or gas estimate.

`node --test tests/*.test.js` runs the dependency-free tests.

## Contract inventory and historical audit

The current selectable project-token catalogue contains these three configured entries. They are project claims, not evidence that the contracts were deployed through Thirdweb or that the tokens are safe.

| Token | Chain | Chain ID | Address |
| --- | --- | ---: | --- |
| EEGO | Base Mainnet | 8453 | `0x2b576C83E722e8E7A07836353b51cB3FC31408ce` |
| FG | Polygon PoS | 137 | `0xdc209cda9a60370a2a97577c75c051221db0b623` |
| BEP | BNB Smart Chain | 56 | `0xeb94a7de26bc2d1522cea11985ea628a84d25fd1` |

The seven addresses communicated for the Thirdweb inventory are preserved in the registry. Four addresses are additional selectable contracts; three inventory labels resolve to same-chain addresses already present in the selectors and are not duplicated. Selector presence means catalogue visibility only, not evidence of liquidity or an executable route. The first column below is the supplied inventory label; the name and symbol columns are the previously read on-chain values. RPC chain IDs and non-empty bytecode were checked on 2026-12-03. “Thirdweb-reported” records the supplied attribution only; public RPC metadata does not prove deployment platform, ownership, or safety.

| Supplied label | Network / chain ID | Address | On-chain name | On-chain symbol | Decimals |
| --- | --- | --- | --- | --- | ---: |
| Sleepi | BNB Smart Chain / 56 | `0xEb94A7De26Bc2d1522Cea11985ea628A84D25FD1` | `Sleepi` | `Sei` | 18 |
| Eego | Base / 8453 | `0x2b576C83E722e8E7A07836353b51cB3FC31408ce` | `Eego` | `Ego` | 18 |
| Gramz | XRPL EVM Sidechain / 1440000 | `0xa3d27fdE75b623593DC6700d45d4c96E90efD386` | `Gramz` | `Grz` | 18 |
| Fing | Polygon PoS / 137 | `0xDc209cdA9a60370a2a97577c75c051221Db0b623` | `Fing` | `Fg` | 18 |
| OP Ether | Optimism / 10 | `0xE4aA2536426F6872D9CA21c0491f7BB543ae2807` | `Sheech` | *(empty)* | 18 |
| Beego | Base / 8453 | `0xb518047FF392545FCBD29480Dc17cA4cadF8fEf4` | `beego` | `beego` | 18 |
| OK | Arbitrum One / 42161 | `0x31Bc17E121f494A024a1FE4AD90Bb6f6D9841bF1` | `Lock` | `Ok` | 18 |

Read-only RPC endpoints used: BNB Smart Chain `https://bsc-dataseed.binance.org`; Base `https://base-rpc.publicnode.com`; XRPL EVM `https://rpc.xrplevm.org`; Polygon `https://polygon-bor-rpc.publicnode.com`; Optimism `https://mainnet.optimism.io`; Arbitrum One `https://arbitrum-one-rpc.publicnode.com`. On each, `eth_chainId`, `eth_getCode`, and ERC-20 metadata calls were checked.

XRPL EVM's chain ID was obtained from `eth_chainId` on `https://rpc.xrplevm.org` (`0x15f900`, decimal `1440000`); it was not inferred from the network name. All six chains are configured for read-only inspection. The quote client does not assume that one provider supports all six.

Three supplied addresses are exact same-network duplicates of the existing project entries, not additional deployments: Sleepi duplicates the BSC address catalogued as BEP; Eego duplicates the Base address catalogued as EEGO; Fing duplicates the Polygon address catalogued as FG. The existing three selectable entries are preserved unchanged. Their current catalogue values disagree with the on-chain values:

| Existing catalogue entry | On-chain name / symbol | Divergence |
| --- | --- | --- |
| BEP (BSC) / `BEP` | `Sleepi` / `Sei` | Both name and symbol |
| EEGO (Base) / `EEGO` | `Eego` / `Ego` | Both name and symbol |
| FG (fing) / `FG` | `Fing` / `Fg` | Name and symbol capitalization |

The other four addresses are distinct additions. OP Ether's supplied label is not its on-chain name, and its symbol call returned an empty string. Inventory labels, contract names, symbols, and addresses are separate fields; no supplied label was substituted for RPC metadata. No swaps were enabled, and no transaction, approval, signature, or deployment was created.

The repository history contains two earlier token-address candidates, both shown only in historical UI configurations that also contained simulated prices, supplies, balances, or liquidity claims. They are kept in the full inventory as non-selectable, unverified candidates; they are not silently substituted for the current project entries:

| Historical candidate | Chain | Chain ID | Address | Evidence |
| --- | --- | ---: | --- | --- |
| EEGO candidate | Base Mainnet | 8453 | `0x2b57ea32e5b38038b36873327177d6ba08ce901b` | Historical UI configuration; token name absent and old market figures were simulated |
| FG candidate | Polygon PoS | 137 | `0xdc20078972b9a10ff0ec7ec36ab43494b6230f30` | Historical UI configuration; old market figures were simulated |

Other non-selectable historical references in the inventory:

| Kind | Chain / chain ID | Address | Status |
| --- | --- | --- | --- |
| ERC-20 external token, PancakeSwap Token (`Cake`, 18) | BNB Smart Chain / 56 | `0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82` | Read-only BSC RPC returned deployed bytecode and these metadata; it is not an EEGO project token |
| Polygon wrapped-token reference, historically labelled WPOL/WMATIC | Polygon PoS / 137 | `0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270` | Historical token-in configuration; live metadata not verified |
| Pool candidate historically claimed to be FG/WPOL on SushiSwap | Polygon PoS / 137 | `0xb02e64dF0482ad99c9CC93326a9deB16827B0960` | Now rechecked on-chain as a SushiSwap V3 pool; current token pair, factory mapping, fee, and active liquidity are reported below |
| Uniswap V3 router reference | Base Mainnet / 8453 | `0x2626664c2603336E57B271c5C0b26F421741e481` | Historical configuration reference; not used |
| SushiSwap router reference | Polygon PoS / 137 | `0x1b02dA8Cb0d097eB8D57A175b88c7D8b47997506` | Historical configuration reference; not used |
| PancakeSwap V2 router reference | BNB Smart Chain / 56 | `0x10ED43C718714eb63d5aA57B78B54704E256024E` | Historical configuration reference; not used |
| PancakeSwap V3 router reference | BNB Smart Chain / 56 | `0x13f4EA83D0bd40E75C8222255bc855a974568Dd4` | Historical configuration reference; not used |
| Router V3 reference (DEX attribution uncertain) | Polygon PoS / 137 | `0xE592427A0AEce92De3Edee1F18E0157C05861564` | Historical configuration reference; not used |
| Router from generic starter template | Network unspecified | `0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D` | Kept with unknown network; not treated as an EEGO contract |

The old page also contained addresses used as connected-wallet/demo values or a recipient-input placeholder (`0x71C67Ed3855a35E0d38B7D0f848970C43B20eB1A`, `0x90F8bf6A479f320ead074411a4B0e7944Ea8c9C1`, `0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE`, `0x38B106fCe9647bdf1e7877Bf73Ce8B0bAD5F97E2`, `0x12f654a2678080C8A4C77d539eB63bd74130f402`, `0x4838B106FCe9647Bdf1E7877BF73cE8B0BAD5f97`). They are not contract catalogue entries. No deployment transaction hashes, verified source links, or Thirdweb dashboard records were supplied or checked, so the Thirdweb attribution and contract ownership remain unverified.

The UI reads bytecode and ERC-20 metadata for supported networks and configured read-only networks. Bytecode presence alone does not establish a contract's identity, Thirdweb origin, token ownership, DEX role, pool membership, or liquidity. Three indexer-discovered pool candidates were confirmed through their on-chain factories on 2026-12-03; positive reserves/active liquidity do not establish economically exploitable depth or a route.

## Quotes and Cloudflare Worker

The current official [0x supported-chains list](https://docs.0x.org/docs/introduction/supported-chains) marks Base (8453), Polygon (137), BNB Smart Chain (56), Optimism (10), and Arbitrum One (42161) as supported by Swap API. XRPL EVM (1440000) is not listed and remains unsupported. This verifies network-level API availability only: none of the seven project tokens or their pairs is confirmed exchangeable until a live quote is returned. The official [AllowanceHolder `getPrice` reference](https://docs.0x.org/api-reference/evm-ap-is/swap/allowanceholder-getprice) documents `GET https://api.0x.org/swap/allowance-holder/price`; `sellAmount` is an integer in token base units, API authentication uses `0x-api-key` and `0x-version: v2`, and a price response is indicative, not a firm or executable quote. The proxy maps the UI's BPS slippage value to the currently documented `slippagePpm` parameter.

`server/zerox-price-proxy.js` is the Cloudflare Worker entry point. It allows only the five listed chain IDs, validates addresses and unsigned base-unit amounts, applies Cloudflare's per-IP rate-limit binding, requires a present, exact CORS origin allowlist, and forwards requests only to the fixed 0x price URL. It has a bounded upstream timeout and response size. It projects only indicative price, route, and status fields; any `transaction`, calldata, allowance, approval, spender, and other execution fields are never returned. The frontend additionally rejects stale/malformed quotes; execution, signatures, and approvals remain disabled. Token decimals are read from the existing on-chain metadata path and used by the frontend to validate user-entered precision and format estimates.

### Cloudflare setup (not deployed)

- **Worker name:** `eego-swap-quote-proxy`
- **Endpoint after deployment:** `https://<your-workers-subdomain>.workers.dev/api/swap/price` (the account subdomain is not known here; this is a template, not a live URL).
- **Config:** [`wrangler.jsonc`](./wrangler.jsonc) defines the entry point, production Pages origin, and a 30-request/60-second per-IP limit. Cloudflare documents this Workers rate limiter as approximate and scoped per location, not a strict global cap. Choose a `namespace_id` unique to your Cloudflare account before deploying.
- **Secret:** set `ZEROX_API_KEY` as a Cloudflare Worker secret, never a `vars` value, source file, GitHub secret, or Actions variable. No key is stored here.
- **Allowed production origin:** `https://ab3-ux.github.io`. Do not add broad wildcards. For local UI testing, allow only the exact local origin temporarily through a local Wrangler override; do not deploy that local origin in the production allowlist.
- **Important:** an `Origin` header is required and must match this allowlist. This blocks requests without an origin but is not authentication; non-browser clients can forge the header. The per-location rate limiter remains approximate and account-level controls are still needed for a strict quota.
- **No logs:** the Worker does not log query parameters, token addresses, IP addresses, API responses, or secrets. Rate limiting uses Cloudflare's injected `CF-Connecting-IP` only as an internal counter key.

Install/use Wrangler 4.36.0 or later (required for the documented rate-limit binding). To test locally, create an untracked `.dev.vars` file containing your own `ZEROX_API_KEY` value. On the local UI only, configure the local Worker URL and local web-server origin, then run:

```html
<script>
  window.EEGO_SWAP_CONFIG = {
    quoteEndpoint: "http://localhost:8787/api/swap/price",
    quoteChainIds: [8453, 137, 56, 10, 42161],
    quoteMaxAgeMs: 30000
  };
</script>
```

```sh
npx wrangler dev --var ALLOWED_ORIGINS:http://localhost:5500
node --test tests/*.test.js
```

For production, after confirming the Cloudflare account, unique rate-limit namespace, production origin, secret permissions, and 0x API quota, run manually:

```sh
npx wrangler secret put ZEROX_API_KEY
npx wrangler deploy
```

Then set `window.EEGO_SWAP_CONFIG.quoteEndpoint` in the page to the actual endpoint shown by Wrangler and publish the frontend change separately through the existing GitHub Pages workflow on `main`. The current frontend supports a cross-origin HTTPS Worker URL, and the Worker returns CORS headers only to the configured origin. No GitHub Actions workflow receives or deploys the 0x key. No Worker has been deployed and no live quote has been obtained in this mission; no endpoint or price should be treated as operational until manually deployed and checked.

The static frontend cannot serve the Worker itself. The current published site has no configured Worker endpoint, so it displays no live 0x price. See the [official 0x guide](https://docs.0x.org/evm/0x-swap-api/guides/swap-tokens-with-0x-swap-api) for the distinction between indicative `/price` and firm `/quote`; this app intentionally uses `/price` only and never forwards a transaction payload.

1inch documentation was also checked as an alternative for the five EVM networks; it requires server-side API credentials and is not integrated. GeckoTerminal's public API provides indexed pool discovery but not an independently verified swap quote; its `xrpl-evm` network listing and token-pool lookup do not establish an XRPL EVM quote source. DexScreener returned no pairs for the seven token-address lookups during this check. Indexer results are therefore candidate discovery only, never proof of live price or usable liquidity. No quote provider is confirmed for XRPL EVM.

[Uniswap deployment documentation](https://developers.uniswap.org/docs/protocols/v3/deployments) was reviewed for the separation between protocol deployments and pool instances. A router address alone does not establish a pool or liquidity. No bridge or cross-chain route is implemented.

## Mission 9 — quote and pool status report

Three indexed pool candidates were confirmed against current on-chain factory/pool calls at the indicated block on 2026-12-03. The UI refreshes these read-only checks when loaded. The two V3 pools report nonzero active liquidity; the V2 pair reports nonzero reserves. These observations confirm pool state, not economically exploitable depth. There is no configured quote endpoint, so all route quotes and prices remain unavailable. For all other token/pair/protocol combinations, “unverified” is not equivalent to “nonexistent.”

| Inventory token | Address | Network | DEX/protocol identified for this contract | Pool | Liquidity | Quote route | Real price | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sleepi (same address as existing BEP entry) | `0xEb94A7De26Bc2d1522Cea11985ea628A84D25FD1` | BNB Smart Chain (56) | PancakeSwap V2 | Confirmed at `0x7f4e9d48659b8c0215cf044285c5fb9d534f6054`; factory `0xca143ce32fe78f1f7019d7d551a6402fc5350c73` | Reserves at block 137168277: 866083357200389 WBNB base units; 2867216024110375592684907731364 Sleepi base units. Positive, but exploitable depth not confirmed | Unavailable | Unavailable | GeckoTerminal candidate, confirmed by BSC RPC factory `getPair`, pair tokens, `getReserves`, and deployed code |
| Eego (same address as existing EEGO entry) | `0x2b576C83E722e8E7A07836353b51cB3FC31408ce` | Base (8453) | No protocol/pool confirmed | Unverified; GeckoTerminal request rate-limited (HTTP 429) | Unverified | Unavailable | Unavailable | 0x supports Base, but no server key/proxy; GeckoTerminal 429; DexScreener returned no pair |
| Gramz | `0xa3d27fdE75b623593DC6700d45d4c96E90efD386` | XRPL EVM (1440000) | No compatible quote source or pool confirmed | Unverified; GeckoTerminal token-pool lookup returned HTTP 404 | Unverified | Unavailable | Unavailable | DexScreener returned no pair; no quote aggregator configured for XRPL EVM |
| Fing (same address as existing FG entry) | `0xDc209cdA9a60370a2a97577c75c051221Db0b623` | Polygon (137) | SushiSwap V3 (indexer label, factory mapping confirmed) | Confirmed at `0xb02e64df0482ad99c9cc93326a9deb16827b0960`; factory `0x917933899c6a5f8e37f31e19f92cdbff7e8ff0e2` | Block 98390442: active liquidity `620228148435618430860867`; pool balances 43278152471875007044 WPOL units and 70555459349962201929413 Fing units. Route depth/exploitability not confirmed | Unavailable | Unavailable | GeckoTerminal candidate, confirmed by Polygon RPC pool token/factory/fee and factory `getPool` |
| OP Ether | `0xE4aA2536426F6872D9CA21c0491f7BB543ae2807` | Optimism (10) | SushiSwap V3 (indexer label, factory mapping confirmed) | Confirmed at `0x4b76b606e3d1960e6ecb23b8bacf0105cf8c87f9`; factory `0x9c6522117e2ed1fe5bdb72bb0ed5e3f2bde7dbe0` | Block 160346188: active liquidity `3626199117696967726670`; pool balances 2000000000000000000 WETH units and 8063434028017671633798 OP Ether units. Route depth/exploitability not confirmed | Unavailable | Unavailable | GeckoTerminal candidate, confirmed by Optimism RPC pool token/factory/fee and factory `getPool` |
| Beego | `0xb518047FF392545FCBD29480Dc17cA4cadF8fEf4` | Base (8453) | GeckoTerminal listed Uniswap V4 pool IDs, not verified on-chain | Unverified; returned identifiers are 32-byte pool IDs, not EVM pool addresses | Unverified | Unavailable | Unavailable | Indexer discovery only; DexScreener returned no pair; no 0x proxy |
| OK | `0x31Bc17E121f494A024a1FE4AD90Bb6f6D9841bF1` | Arbitrum One (42161) | No protocol/pool confirmed | Unverified; GeckoTerminal request rate-limited (HTTP 429) | Unverified | Unavailable | Unavailable | 0x supports Arbitrum One, but no server key/proxy; DexScreener returned no pair |

Pool checks use `EegoSwapEngine.inspectV2Pool` and `inspectV3Pool`. The V2 check validates `getPair`, pair token addresses and reserves; the V3 check validates the pool/factory mapping, token pair, fee tier and active liquidity. Both record a block and verification time and fail closed on RPC errors. No router/factory is used for execution.

## Thirdweb V5 and future liquidity

The repository has no package manifest or Thirdweb SDK integration. The seven addresses above were provided for inventory and verified using read-only EVM RPC calls; this does not independently confirm Thirdweb deployment or contract type. No dashboard access or SDK package was added. Ethers.js remains the read-only RPC and MetaMask integration. A Thirdweb V5 adapter is deferred because it is not required for this read-only inventory.

Before enabling swaps:

1. Verify token ownership, metadata, network, code, and security independently; resolve any catalogue/on-chain discrepancy explicitly.
2. Deploy and review the Cloudflare quote Worker with server-side credentials; configure its cross-origin endpoint and test supported-chain behavior.
3. Configure verified DEX factory/quoter contracts per chain, ingest current pool state, validate reserves, and add tests for pool freshness, liquidity depth, fee tiers, price impact, and RPC failures.
4. Compare actual routes and simulations; display quote expiry, slippage, fees, gas confidence, and insufficient-liquidity conditions.
5. Add a separately reviewed execution layer with validated router allowlists, chain/address/calldata/value checks, explicit user review, and manual approvals only. Keep it disabled until the security review passes.

Adding liquidity later must remain a separate, explicit user action: select a verified DEX and pool, confirm token pair/fee tier and current pool state, calculate deposit amounts and price range, simulate, then require a user-reviewed transaction. This project currently creates no pools and adds no liquidity.
