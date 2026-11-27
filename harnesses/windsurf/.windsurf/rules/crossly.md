---
trigger: always_on
description: Crossly API rules: seller vs buyer credentials, PATs never in frontend code (only crossly_pk_ keys), money units, raw-body webhook verification, pagination, the error envelope and correlationId, rate limits and Retry-After.
---

<!-- Generated from src/rules.md by scripts/build.mjs. Edit the source, then run `node scripts/build.mjs`. -->

# Crossly: rules for AI coding agents

These rules tell an AI coding agent how to write code against the **[Crossly](https://crossly.net) API**, the multi-marketplace crossposting platform for resellers. Follow them exactly. **Do not invent endpoints, SDK methods, scopes, event names or fields.** When unsure, read the OpenAPI specs (https://crossly.net/openapi/seller.json and https://crossly.net/openapi/buyer.json) or the docs at https://crossly.net/docs.

## 1. Two APIs, two principals

| | Seller API | Buyer API |
|---|---|---|
| Acts on | a seller's store: inventory, listings, crossposting, orders, sales, webhooks, automations | a shopper's own cart, orders, wishlists, offers, cashback |
| Paths | `/v1/*` | `/v1/buyer/*` |
| Credential | personal access token, or OAuth access token with seller scopes `<domain>:<read\|write>` | OAuth access token with `buyer:*` scopes. There is no buyer PAT |
| TypeScript | `@crossly/sdk` (`createClient({ pat })`) | `@crossly/buyer-sdk` (`createBuyerClient({ token })`) |
| Python | `pip install crossly` | `pip install crossly-buyer` |

- Base URL: `https://crossly.net/api` (so `GET /v1/me` is `https://crossly.net/api/v1/me`). Sandbox: `https://sandbox.crossly.net/api`.
- A seller token is refused by buyer endpoints and the reverse. A 401 on a correct-looking call usually means the other API's token.
- Credentials carry their environment: `…_live_…` works only on crossly.net, `…_test_…` only in the sandbox (`401 credential_environment_mismatch` otherwise).

## 2. The right credential in the right place

| Credential | Shape | May be used |
|---|---|---|
| Personal access token | `crossly_pat_<live\|test>_<8 hex>_<32 chars>` | **Server-side only** (scripts, CI, back-ends, agents) |
| OAuth access token | JWT from `https://crossly.net/atlas/oauth2/token` (`aud` `https://crossly.net/api/v1`, 8 h) | **Server-side only**, for a third-party app acting for a seller or shopper |
| Publishable key | `crossly_pk_<live\|test>_<hex>` | **The only Crossly credential allowed in frontend code.** Embeds (`@crossly/embed`): reads one storefront's active listings and starts a checkout |
| Experience key | `crossly_ek_<live\|test>_…` | Creator back-ends only (worlds, items, game packages) |
| Webhook signing secret | 64 hex characters | Server-side, to verify deliveries |

Rules:

- **Never put a PAT, an OAuth token, a client secret or a webhook secret in browser code, a mobile bundle, or a `NEXT_PUBLIC_` / `VITE_` / `PUBLIC_` / `EXPO_PUBLIC_` variable.** Browser code gets `crossly_pk_…` and nothing else; anything else goes through your own back-end.
- Read secrets from the environment (`CROSSLY_PAT`, `CROSSLY_WEBHOOK_SECRET`). Never hard-code or commit them, and never log the `Authorization` header. The 8-hex PAT prefix is safe to log; the rest is not.
- Request the least scope that works: a crossposter needs `inventory:read` + `listings:write`; fulfilment `orders:read` + `fulfillment:write`; reporting `sales:read` / `analytics:read`; webhooks `webhooks:read` / `webhooks:write`. Third-party apps can never request `*`, `billing:write`, `payouts:write`, `funding:write`, `apps:read`, `apps:write`.
- OAuth apps: issuer `https://crossly.net/atlas`, authorization code with **PKCE S256** (required), `resource=https://crossly.net/api/v1`, `openid` in every scope list, `offline_access` for a refresh token. Refresh tokens rotate: persist the new one every time.
- `@crossly/sdk` 0.2.0 and `@crossly/buyer-sdk` 0.1.0 check token prefixes in their constructors (`crossly_pat_` / `crossly_oat_` / `cbx_`, and `crossly_oat_` for the buyer SDK). Current OAuth access tokens are JWTs, so with an OAuth token call the API with `fetch` and `Authorization: Bearer <token>`.

## 3. Money

- **Read the field name.** Fields ending in `Cents` are integer cents. The buyer API returns integer cents everywhere. The embed API returns `priceCents`.
- Seller listing `price`, and order and sale `salePrice`, `platformFee`, `netProfit`, `unitPrice`, `total` are **dollars** (decimal strings such as `"84.00"` on listings and sales, JSON numbers on orders). `POST /v1/listings` takes `data.price` in dollars.
- Never do money arithmetic in binary floating point. Convert to integer cents at the boundary (`Math.round(Number(x) * 100)` on a dollar string), compute in cents, format at the edge.

## 4. Webhooks: verify the raw body

`Crossly-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<rawBody>")>`; also `Crossly-Event` and `Crossly-Delivery-Id`. Body `{ id, type, created, data }`.

- Verify the **raw request bytes** before any JSON parsing (Express `express.raw({ type: 'application/json' })`, Next.js `await request.text()`, Flask `request.get_data()`, FastAPI `await request.body()`). Never `JSON.stringify(req.body)`.
- Compare in **constant time** (`crypto.timingSafeEqual`, `hmac.compare_digest`, `hash_equals`), case-sensitively: lowercase hex only.
- Reject when `|now − t| > 300` seconds. Check the signature first, then freshness.
- Parse the header field by field and ignore unknown fields (a future `v2=`). Reject a missing `t` or `v1` as malformed.
- The secret's UTF-8 bytes are the HMAC key; don't hex-decode it.
- Prefer the SDK verifiers: `verifyWebhook(rawBody, header, secret)` from `@crossly/sdk` (async, throws `WebhookVerificationError` with `reason` `malformed_header` | `bad_signature` | `timestamp_out_of_tolerance` | `missing_secret`), or `verify_webhook` from `crossly.webhooks` in Python.
- Respond 2xx within 10 seconds and do the work asynchronously. Delivery is at-least-once: **dedupe on the body `id`**.
- Register with `POST /v1/webhooks` (`{ url, events, description }`); the `secret` is returned once. Test with `POST /v1/webhooks/{id}/test`.

## 5. Pagination

- List endpoints take `page` (1-based) and `limit` (default 25, max 100; larger values are clamped) and return `{ data: [...], pagination: { page, limit, total?, pages? } }`. The array is always under `data`.
- `/v1/listings`, `/v1/orders`, `/v1/sales`, `/v1/inbox`, `/v1/customers` and `/v1/returns` omit `total`/`pages`: loop until `data.length < limit`.
- To sync, use `updatedSince=<ISO 8601>` where an endpoint supports it (`/v1/listings`, `/v1/orders`) rather than re-walking every page.

## 6. Errors and correlationId

- Every 4xx and 5xx body is `{ "error": { "code": "…", "message": "…", "details": … }, "correlationId": "…" }`.
- Branch on `error.code` (stable); never on `message` (wording changes). Log `status`, `error.code` and `correlationId` together, and include the `correlationId` in bug reports to Crossly.
- `401` (`missing_authorization`, `invalid_token`, `credential_environment_mismatch`): fix the credential, don't retry. `403 insufficient_scope` names `error.required` and `error.have`: request a token with that scope, don't retry. `503 atlas_unavailable`: retry shortly.
- `402 plan_limit_reached`: nothing was written; surface it. `409`: state conflict. `422 idempotency_key_reused`: same key, different body.
- The TypeScript SDK throws `CrosslyAPIError` (`status`, `code`, `details`); the Python SDK raises `crossly.ApiException` (`status`, `body`).

## 7. Rate limits and retries

- Quotas are per minute per credential: writes depend on the plan (Free 15, Starter 60, Pro 240, Business 1,000, Scale 2,000), reads are 1,200. Every response carries `X-Quota-Limit`, `X-Quota-Remaining`, `X-Quota-Reset`.
- On `429` (`rate_limited` or `retry_storm`) wait **at least `Retry-After` seconds** (plus jitter) before retrying. Failed requests and the 429 count against the quota, so never retry in a tight loop. The SDK does not retry for you.
- Never retry `400`, `401`, `402`, `403`, `404`, `409` or `422` unchanged: more than 20 identical failures in 10 minutes trip `retry_storm`.
- Send `Idempotency-Key: <uuid>` on every POST/PATCH that may be retried (SDK: `{ idempotencyKey }`), and reuse the same key for the retry. Replays answer with `Idempotent-Replayed: true`.
- Batch writes: `POST /v1/listings/bulk`, `POST /v1/listings/bulk-update`, `POST /v1/inventory/bulk-quantity`. Prefer webhooks to polling.

## 8. Crossposting is asynchronous

- `POST /v1/listings` (`{ inventoryItemId, platforms: [...], data: { title, price, … } }`) returns `{ listing, jobs, skipped, warnings }` immediately. Poll `GET /v1/listings/{id}` and read `platformListings[].status` (`pending` → `active` or `failed`) for the outcome. `skipped` lists platforms refused before a job was queued.
- Link listings to an inventory item (`inventoryItemId`, or `createInventoryItem: true`) so a sale decrements stock and delists the other platforms.
- Never call a marketplace directly for an item Crossly manages; go through the Crossly API so the sale cascade keeps working.

## 9. Things that do not exist

- No buyer endpoint completes a purchase; no `GET /v1/sales/{id}`; no job-status endpoint for crosspost jobs. Don't write code that calls them.
- If an endpoint, field or event isn't in the OpenAPI specs or https://crossly.net/docs, say so instead of guessing.

## References

- Docs: https://crossly.net/docs · Auth: https://crossly.net/docs/api-authentication · Scopes: https://crossly.net/docs/api-scopes
- Errors: https://crossly.net/docs/api-errors · Rate limits: https://crossly.net/docs/api-rate-limits · Pagination: https://crossly.net/docs/api-pagination · Webhooks: https://crossly.net/docs/api-webhooks
- SDKs and tools: https://github.com/crossly-dev (`@crossly/sdk`, `@crossly/cli`, `@crossly/mcp`, `@crossly/embed`)
- MCP server for agents: `npx -y @crossly/mcp` with `CROSSLY_PAT`
- Claude Code users: `/plugin marketplace add crossly-dev/crossly-skills`
