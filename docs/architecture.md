# Canup: Architecture

Design notes for this app: Next.js 16, MongoDB with Mongoose 9, Cloudinary images. The store sells worldwide in US dollars, customers pay with **cash on delivery**, and staff update deliveries by hand in the admin. Where these notes and the code differ, the code is right.

## 1. Shape of the system

A single Next.js 16 application, with no separate backend service.

```
Browser ──► proxy.ts (Node runtime)
              │  session refresh/rotation, admin route gate
              ▼
           App Router
              ├─ (store)/…           Server Components: home, shop, product, search, cart, checkout, account
              ├─ admin/…             Server Components + Client islands (tables, forms, uploads)
              ├─ Server Actions      all first-party mutations (cart, checkout, profile, admin CRUD)
              └─ api/… Route Handlers  only where an external party calls us or a non-HTML response is needed:
                                      Google OAuth callback, SMS delivery-report webhook,
                                      search suggestions (GET JSON), CSV exports, invoice PDFs, cron endpoints
              ▼
           src/server/*  domain services (pure TS, no React); multi-document writes in MongoDB transactions
              ▼
           MongoDB replica set   object storage (R2 prod / public/ dev)   SMS   SMTP   Google
```

### Data layer (MongoDB)
- **Models:** `src/server/models/*` (Mongoose 9), 35 collections. Product variants and images are embedded in the product; cart and wishlist items are embedded; order lines, status history and shipments are embedded in the order. Inventory, payments, refunds, webhook events and redemptions are separate collections, because each needs its own atomic counter or unique key.
- **Replica set required.** Checkout writes the order, stock reservations and coupon usage in one multi-document transaction, and MongoDB only supports transactions on a replica set. Locally, the Homebrew `mongod` runs as single-node set `rs0` (config backup: `/usr/local/etc/mongod.conf.bak-before-replset`). Production must also be a replica set, which every Atlas tier is.
- **Schema ownership:** `scripts/canup/setup-db.ts` creates collections, server-side validators and indexes, and is idempotent. Apps and scripts connect with `autoCreate: false, autoIndex: false`, so nothing is created implicitly at runtime.
- **Type safety:** document types come from `InferSchemaType`. Models are registered with `defineModel(name, schema, collection)`, which also refuses to reuse a model name already owned by the old canup code (`User`, `AuditLog`, `Category`, `Redirect` clash until that code is removed). Don't pass explicit generic document types to `mongoose.model`: it makes `tsc` run out of memory.
- **Commands:** `npm run canup:setup-db`, `npm run canup:import`, `npm run canup:verify`.

Rules:
- Every read or write of protected data goes through `src/server/auth/dal.ts` (`requireCustomer()`, `requirePermission("orders.refund")`). Proxy checks are only optimistic. The DAL is the real gate, as the Next.js auth guide recommends.
- Client Components never import from `src/server`. `server-only` enforces this at build time.
- All input is parsed with Zod at the boundary: Server Action arguments, route handler bodies and webhook payloads.
- Money is integer paise everywhere, including in the browser. Values are formatted only for display.

### Target source layout

```
scripts/canup/         setup-db (collections, validators, indexes), create-admin, tests
src/app/(store)/        storefront routes
src/app/admin/          admin routes (layout requires a staff session with step-up)
src/app/api/            webhooks, oauth, exports, cron
src/server/             auth/, catalogue/, cart/, pricing/, checkout/, payments/, orders/, inventory/,
                        promotions/, notifications/, audit/, storage/, rate-limit/, db.ts
src/components/store/   storefront UI
src/components/admin/   admin UI
src/lib/                framework-agnostic helpers (money, slugs, phone parsing)
```

## 2. Authentication and sessions

### 2.1 Customer sign-in methods
1. **Mobile + OTP.** The same flow signs in and registers. The first verification of a new number creates the user.
2. **Google.** OAuth 2.0 authorisation code flow with PKCE, `state` and `nonce`. The ID token is verified against Google's JWKS, and `email_verified` must be true.
3. **Existing session.** No OTP while a valid session exists, for up to 90 days.

**OTP flow** (`src/server/auth/otp.ts`):
- Generation: a 6-digit code from `crypto.randomInt`. The length is configurable in `settings`.
- Storage: `HMAC-SHA256(code, OTP_PEPPER)` only. The code is never stored or logged.
- Lifetime: valid for 5 minutes. A partial unique index allows one live OTP per mobile and purpose; a resend replaces it.
- Resend: 30-second cooldown, at most 5 sends per mobile per hour and 10 per IP per hour. Limits live in `rate_limit_buckets`, so they hold across app instances.
- Verification: at most 5 attempts, then the OTP locks. Codes are compared in constant time.
- Abuse controls: the same wording comes back whether or not the number is registered, so accounts can't be enumerated. Numbers from any country are accepted and stored with their country code.
- Logging: each send, resend, delivery report, success, failure and lockout is written to `otp_events`.
- Delivery status: the SMS provider's delivery-report webhook updates `otp_verifications.deliveryStatus`.

**Account linking:** a Google sign-in whose verified email matches an existing account is *not* merged automatically. The server creates an `account_link_requests` row and sends an OTP to that account's mobile. Only a verified OTP attaches the Google identity. An email that matches nothing creates a new user. A mobile number is collected later, at checkout or in the profile, and verified by OTP.

### 2.2 Session model (90-day persistent login)
| Item | Value |
|---|---|
| `sessions` document | One per device. `expiresAt` = sign-in + **90 days (absolute, never extended)**. `idleExpiresAt` = 30 days sliding. The model's validation rejects anything longer than 90 days; a TTL index purges sessions a week after they expire. |
| Access cookie `__Host-canup_at` | JWT (HS256, `jose`), **10 minutes**, containing `sid`, `uid` and `kind`. HttpOnly, Secure, SameSite=Lax, Path=/. |
| Refresh cookie `__Host-canup_rt` | 256-bit random opaque token; only its SHA-256 is stored in `refresh_tokens`. HttpOnly, Secure, SameSite=Lax, Path=/. The cookie's Max-Age matches the session's remaining lifetime. |
| Rotation | `proxy.ts` handles requests whose access token has expired but whose refresh cookie is present. In one transaction it marks the old token `usedAt`, issues a new one and bumps `idleExpiresAt`. It then sets both cookies on the response, and on the forwarded request so Server Components see them immediately. |
| Reuse detection | A refresh token that is already `usedAt` gets the **whole session revoked** (`TOKEN_REUSE`) and both cookies cleared. A 30-second grace window lets parallel tabs share one rotation without false positives. |
| Revocation | `revokedAt` takes effect at the next DAL call, because the DAL checks the session document on every protected read (deduplicated per request with React `cache`). The proxy's JWT check is only for routing. |
| Revoke triggers | Logout; "sign out other devices"; admin revoke; suspension (all sessions); security changes such as a mobile number change or a Google link or unlink (all other sessions). |
| Device list | Customers see their active sessions (device label from the user agent, IP city if available, last seen) and can end any of them. |
| Tokens in JS | None. Nothing auth-related goes in localStorage. |

Admins use the same collections with `kind = ADMIN`: 12-hour absolute lifetime and 30-minute idle timeout.

### 2.3 Admin access
- Signing in to `/admin` needs **Google sign-in followed by OTP step-up** to the staff member's verified mobile (`stepUpVerifiedAt`).
- Having a Google account grants nothing. Access requires at least one row in `user_roles`, created by a Super Admin and recorded in the audit log.
- Permissions are checked server-side with `requirePermission(key)` in every admin Server Action and route handler. The UI hides what a role can't do, but hiding is cosmetic.

| Permission group | Super Admin | Product Mgr | Order Mgr | Marketing Mgr | Support |
|---|:-:|:-:|:-:|:-:|:-:|
| products, brands, categories, inventory | ✓ | ✓ | read | read | read |
| orders, shipping, returns | ✓ | read | ✓ | read | read |
| refunds | ✓ | | ✓ | | |
| promotions, banners, homepage | ✓ | | | ✓ | |
| customers (view, notes) | ✓ | | ✓ | | ✓ |
| customers (suspend, revoke sessions) | ✓ | | | | |
| reports: sales and finance | ✓ | | | | |
| staff, roles, settings | ✓ | | | | |

## 3. Catalogue
- Products belong to a category and have variants (one per size), each with its own SKU, prices, images and stock.
- **SKUs:** unique across all products and editable in the admin.
- **URLs:** `/products/{slug}`.
- **Search:** a weighted MongoDB text index (`product_search`: name, subtitle, SKU) handles full-word search. Prefix suggestions use anchored case-insensitive regex on indexed fields, which is fine at 400 products. If typo tolerance is needed later, Atlas Search (Lucene) can replace both without a schema change. Suggestions come from a cached `GET /api/search/suggest?q=`. Recent searches stay in the browser only.
- **Listing:** server-side filter, sort and paginate on `products`, using the denormalised `minSalePrice`, `maxDiscountBps`, `soldCount` and `ratingAverage`. Filters and sort are in the URL, so pages are shareable and crawlable. Page size is 24 for the store and 20/50/100 for admin.

## 4. Cart, pricing, checkout and inventory

### 4.1 One pricing engine
`src/server/pricing/price-cart.ts` is a **pure, deterministic function**:
`priceCart({ lines, customer, couponCode, shippingMethod, country, now }, rules) → Quote`.
- Cart display, checkout, and order creation all call it with data re-read from the DB. The client never sends prices.
- Order of application: line prices (variant `salePrice`) → automatic promotions → coupon → stacking resolution (non-stackable promotions compete, the highest customer benefit wins, priority breaks ties; stackable ones may combine) → per-promotion `maxDiscount` and line-level allocation → shipping (method charge, free above threshold, FREE_SHIPPING promotions) → packing → tax.
- BUY_X_GET_Y gives the cheapest qualifying units free or discounted (configurable).
- The engine's output is stored in `orders.pricingSnapshot`, and the `orders` collection validator enforces `grandTotal = subtotal − discount + shipping + packing + tax`.
- **Data the admin must enter:** at least one delivery method; checkout refuses to continue without one. Tax rate is per product and optional.

### 4.2 Checkout transaction
1. The client sends `idempotencyKey`, address, shipping method and coupon. Server: re-price; then in **one MongoDB transaction** (`session.withTransaction`, which retries transient errors):
   - insert the order (unique `idempotencyKey`, so a retry returns the same order);
   - reserve stock per line with `inventory.updateOne({ variantId, $expr: { $gte: [{ $subtract: ["$onHand", "$reserved"] }, q] } }, { $inc: { reserved: q } })`; `matchedCount === 0` means out of stock, so the whole transaction aborts (verified: no oversell);
   - write `RESERVE` inventory movements;
   - record coupon usage with a conditional `$inc` that respects `usageLimitTotal`, also enforced by the collection validator.
2. The order is confirmed straight away as cash on delivery: `paymentStatus` stays `PENDING` until staff record the cash, then becomes `CAPTURED`. The reservation turns into a `SALE` (onHand −q, reserved −q).
3. A cron sweep cancels unpaid orders past `reservationExpiresAt` and releases their stock (`RELEASE` movements).
4. Guest checkout is supported: `orders.userId` is null and contact details are snapshotted. Guest order lookup uses order number + OTP to the order's mobile.

### 4.3 Integrity enforced by MongoDB itself (`setup-db.ts` validators)
These validators apply to every write, including raw `updateOne`/`$inc` that skip Mongoose validation.
- `inventory`: `onHand ≥ 0`, `reserved ≥ 0`, `reserved ≤ onHand`.
- `products`: every **active** variant has `salePrice ≤ regularPrice`, and prices are non-negative.
- `orders`: grand total equals its components.
- `product_reviews`: rating 1–5. `promotions`: `usageCount ≤ usageLimitTotal`. `payments`: amount ≥ 1.
- Unique and partial indexes: one live OTP per mobile and purpose; unique SKU across all products; unique slug, order number, idempotency key and notification dedupe key.
- Mongoose-level validation (app writes): session ≤ 90 days, coupon code required, Buy X Get Y quantities, a cart variant appears once, and order line totals add up.

## 5. Payments and delivery
- Cash on delivery only. Staff record the cash on the order page after delivery. No payment partner is connected.
- Refunds are paid by hand and recorded on the order (permission `orders.refund`); the total can never exceed what was received.
- No delivery partner is connected. Staff enter who delivers, the tracking number and link, and each status change.
- Delivery area (admin setting): worldwide, chosen countries, everywhere except chosen countries, or chosen postal codes in one country. Delivery methods can also be limited by country.

## 6. Orders, notifications, jobs
- Status transitions are defined once in an allowed-transitions table. Each change appends to the order's embedded `statusHistory` (who, when, why) and queues notifications.
- Notifications are rows in `notifications`, sent by a dispatcher. The `dedupeKey` (unique) blocks duplicates. Channels: SMS (OTP and order updates), email (SMTP), WhatsApp (only if a provider is configured), and in-app.
- Scheduled jobs:
  - every 5 minutes: release expired reservations;
  - every minute: dispatch notifications;
  - hourly: purge expired OTPs, rate-limit buckets and sessions;
  - daily: low-stock digest.

  These run through cron endpoints protected by `CRON_SECRET`. The trigger depends on hosting: Vercel Cron, or a system cron calling the URL on a VPS.

## 7. Images and storage
- Images are stored in Cloudinary. Admin uploads are validated by magic bytes, limited in size and de-duplicated by SHA-256.

## 8. SEO and performance
- Product, category and brand pages are server-rendered with `generateMetadata`: a unique title and description (generated from name and description when the SEO fields are empty), a canonical URL, Open Graph, and JSON-LD `Product`, `Offer` and `BreadcrumbList`.
- `sitemap.ts` and `robots.ts` already exist in the repo pattern and will be rewritten for products and categories.
- Catalogue reads are cached and revalidated by tag (`product:{id}`, `catalogue`) when the admin saves. Images go through `next/image` with explicit dimensions (no layout shift) and responsive `sizes`. Client JS is limited to the gallery, variant picker, cart drawer, filters drawer and checkout.

## 9. Environment variables
| Variable | Purpose |
|---|---|
| `MONGODB_URI` | database |
| `SESSION_SECRET`, `OTP_PEPPER` | sign-in security |
| `NEXT_PUBLIC_SITE_URL` | the live Canup address, used in links, sitemap and emails |
| `NEXT_PUBLIC_CONTACT_EMAIL`, `SUPPORT_EMAIL` | public contact address; address used in customer emails |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp number with country code; buttons are hidden until it is set |
| `NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_FACEBOOK_URL` | Canup profiles; icons are hidden until set |
| `NEXT_PUBLIC_STORE_TIMEZONE` | IANA time zone such as `Australia/Sydney` for reports, offers and emails; default UTC |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | outgoing email |
| `EMAIL_FROM_ADDRESS`, `EMAIL_FROM_NAME`, `EMAIL_REPLY_TO` | sender shown to customers |
| `EMAIL_ADMIN_TO`, `SMS_ADMIN_TO` | who is told about new orders |
| `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | outgoing SMS |
| `CRON_SECRET` | protects the scheduled endpoints |

## 10. API surface (first-party contracts)
Server Actions (typed inputs via Zod; each returns `{ ok: true, data } | { ok: false, error: { code, message, fields? } }`):
- `auth.requestOtp({ mobile, purpose })`, `auth.verifyOtp({ mobile, code })`, `auth.logout()`, `auth.revokeSession({ sessionId })`, `auth.revokeOtherSessions()`
- `cart.add({ variantId, quantity })`, `cart.update`, `cart.remove`, `cart.applyCoupon({ code })`, `cart.mergeGuestCart({ lines })`, `cart.quote({ shippingMethodId?, country? })`
- `checkout.placeOrder({ idempotencyKey, addressId | address, billing?, shippingMethodId, couponCode?, note? })` → the confirmed order
- `account.*` (profile, addresses, wishlist, reviews), `orders.requestCancellation`, `orders.requestReturn`
- `admin.products.*`, `admin.orders.*`, `admin.customers.*`, `admin.promotions.*`, `admin.content.*`: each starts with `requirePermission`

Route Handlers:
- `GET /api/auth/google`
- `GET /api/auth/google/callback`
- `POST /api/webhooks/sms`
- `GET /api/search/suggest`
- `GET /api/admin/exports/{products|orders|customers|reports}.csv`
- `GET /api/orders/{id}/invoice.pdf`
- `POST /api/cron/{release-reservations|dispatch-notifications|cleanup}`
