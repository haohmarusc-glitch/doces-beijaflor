# Threat Model

## Project Overview

Doces Beija-Flor is a Node.js/TypeScript e-commerce landing page and store for an artisanal sweets shop. It uses Express 5 as the HTTP framework with no external database — all data (leads, orders, products) is persisted to local JSON files. The checkout flow generates a static Pix BR Code for payment; confirmation is manual (store owner checks bank statement and marks order paid in the admin panel). The app is deployed on Replit.

**Tech stack:** Node.js + TypeScript (tsx), Express 5, QRCode library, Vitest for tests.

**Users:**
- Public visitors: browse products, submit lead form (name + WhatsApp → coupon), place orders.
- Store owner (admin): views leads and orders, updates order status via `/admin.html` panel secured by `ADMIN_TOKEN`.

## Assets

- **Lead PII** — customer names and WhatsApp numbers collected for marketing. Stored in `data/leads.json`.
- **Order data** — customer names, phone numbers, delivery addresses, items, and totals. Stored in `data/orders.json`.
- **ADMIN_TOKEN** — the single credential controlling access to the admin panel. Compromise exposes all leads, all orders, and allows order status manipulation.
- **PIX_KEY** — the store's Pix key embedded in QR codes. Exposure allows unauthorized payment requests to be attributed to the store owner.
- **Application secrets** — `ADMIN_TOKEN`, `PIX_KEY` are environment variables. They must not appear in responses, logs, or client bundles.

## Trust Boundaries

- **Browser to API** — All client requests (from public visitors and the admin) cross this boundary. The server must enforce authorization before returning data.
- **Public vs. Admin surface** — `/api/products` and `POST /api/orders` are public. `/api/leads` (GET), `/api/orders` (GET), and `/api/orders/:id/status` (POST) require the `X-Admin-Token` header.
- **Order token boundary** — `/api/orders/:id/pix.png` is semi-public; it requires a per-order random `token` query parameter to prevent sequential ID enumeration. Sequential order IDs are otherwise guessable.

## Scan Anchors

- **Production entry points:** `src/app.ts` (all routes), `src/index.ts` (server start)
- **Highest-risk areas:** admin authentication in `requireAdmin()` (src/app.ts:114–124), order creation price calculation (src/app.ts:155–178)
- **Public surface:** `GET /api/config`, `POST /api/leads`, `GET /api/products`, `POST /api/orders`, `GET /api/orders/:id/pix.png`
- **Admin surface:** `GET /api/leads`, `GET /api/orders`, `POST /api/orders/:id/status`
- **Static files:** `public/` (index.html, loja.html, admin.html)
- **Dev-only:** `src/__tests__/` — test files, not reachable in production

## Threat Categories

### Spoofing

The admin panel uses a single shared secret (`ADMIN_TOKEN`) compared via `X-Admin-Token` header. There is no session management, no MFA, and no rate limiting. An attacker who guesses or brutes the token gains full admin access. Token comparison uses JavaScript's `!==` operator, which is not constant-time, enabling a theoretical timing side-channel.

**Required guarantees:** `ADMIN_TOKEN` MUST be randomly generated and sufficiently long (≥ 32 chars). Rate limiting MUST be applied to admin-authenticated endpoints.

### Tampering

Order prices are recalculated server-side from the product catalog — the client supplies only `productId` and `qty`. This is correctly implemented and prevents price manipulation.

Product data is loaded from `data/products.json` on every request; this file is writable by anyone with filesystem access to the Replit container.

### Information Disclosure

All leads (names + phone numbers) and all order details are returned in bulk by `/api/leads` and `/api/orders` without pagination or field filtering. If the admin token is compromised or brute-forced, all customer PII is exposed in a single request.

No HTTP security headers (CSP, X-Content-Type-Options, X-Frame-Options) are set, increasing risk from XSS and clickjacking.

### Denial of Service

No rate limiting exists on any endpoint. The `POST /api/leads` and `POST /api/orders` endpoints write to disk on every call, making them susceptible to resource exhaustion through rapid repeated requests. There is no body-size limit explicitly configured (Express defaults apply at 100 KB).

### Elevation of Privilege

No privilege escalation paths beyond admin token brute force. There are no roles or secondary admin accounts. Order status can only be changed by authenticated admins.
