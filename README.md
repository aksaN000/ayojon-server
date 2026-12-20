# Ayojon API

[![CI](https://github.com/aksaN000/ayojon-server/actions/workflows/ci.yml/badge.svg)](https://github.com/aksaN000/ayojon-server/actions/workflows/ci.yml)

REST API for [Ayojon](https://github.com/aksaN000/ayojon-client), an equipment rental marketplace for Bangladesh. It handles listings, live availability, bookings, Stripe payments, deposits, reviews, favorites, role-based dashboards and analytics.

**Live site:** https://ayojon-rentals.vercel.app

**Live API:** https://ayojon-rentals-api.vercel.app

## Architecture

```mermaid
flowchart LR
  user([Browser]) --> site["Next.js site<br/>Vercel, Mumbai"]
  site -- "Better Auth sessions<br/>and Google sign-in" --> db[("MongoDB Atlas")]
  site -- "REST with a short-lived JWT" --> api["Express API<br/>Vercel, Mumbai"]
  api -- "verifies the JWT with<br/>the site's public keys" --> site
  api --> db
  api -- "Checkout and refunds" --> stripe["Stripe"]
  stripe -- "webhook confirms payment" --> api
  api -- "photo uploads" --> imgbb["imgbb"]
  cron["Vercel cron, 2 am Dhaka"] -- "booking status job" --> api
```

The site signs people in with Better Auth and hands the browser a short-lived JWT. The API checks that token against the site's public keys, so the two apps never share a secret. Bookings are reserved inside a MongoDB transaction, which is what keeps stock from being double booked. CI runs the double-booking test (`npm run test:race`) against a real MongoDB replica set on every push.

## Tech stack

- Express 5 with TypeScript
- MongoDB native driver with multi-document transactions and aggregation pipelines
- jose for verifying JWTs issued by BetterAuth on the client
- Stripe for Checkout, webhooks and refunds
- zod for request validation
- node-cron for the booking status job

## Authentication and roles

Users log in on the Next.js client with BetterAuth. The client gets a short-lived JWT and sends it as `Authorization: Bearer <token>`. The API verifies the token against the client's public keys at `/api/auth/jwks`, then loads the user from the database, so a role change by an admin takes effect immediately and suspended accounts are refused.

Middlewares in `src/middleware/auth.ts`:

| Middleware | Allows |
|---|---|
| `verifyToken` | Any logged-in, active user |
| `verifyRenter` | Customers |
| `verifyOwner` | Equipment owners |
| `verifyAdmin` | Admins |

The step-by-step workflow for each role, including listing approval and owner verification, is described in the [client README](https://github.com/aksaN000/ayojon-client#how-each-role-works).

## How booking works

1. `GET /equipment/:id/quote` returns how many units are free for a date range and the price breakdown: rental (units of the rental type times price times quantity), setup or operator, delivery and the refundable deposit. If not enough are free, it suggests the nearest dates that work.
2. `POST /bookings/checkout` runs a MongoDB transaction that bumps a counter on the equipment, counts every active booking on each day of the range (plus buffer days), and inserts a `pending_payment` hold only if stock is still free. Concurrent bookings for the same item conflict inside the transaction and are retried, so stock can never be oversold. It then creates a Stripe Checkout session in BDT.
3. The `checkout.session.completed` webhook (with the success page as a fallback) confirms the booking and records the payment in the `payments` collection. Expired sessions release the hold.
4. Every booking gets two random 6-digit codes, a pickup code and a return code, that only the renter can see. The owner records the handover by entering the pickup code and the return by entering the return code, together with condition photos, so each step proves the renter was present. Codes are compared in constant time, never sent to owners or admins, and five wrong tries lock the booking for 15 minutes. Sample bookings by sample renters, who cannot log in, show their codes to the owner so the demo can be tried.
5. At return the owner refunds the deposit in full or claims part of it with a reason. The rest is refunded at once through the Stripe refunds API; the claimed amount is held. The renter can accept the claim or dispute it within 48 hours (no reply counts as accepted), and an admin decides disputes by keeping all, none or part of it. Held claims are not counted in the owner's earnings until settled.

`npm run test:race` fires 100 simultaneous booking requests for the same chairs and checks that exactly the available stock is booked: 0 double bookings.

## Endpoints

Every route the site uses, with who can call it.

<details>
<summary>Show all 46 endpoints</summary>

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/equipment` | public | Approved equipment with `search`, `category`, `district`, `rentalType`, `minPrice`, `maxPrice`, `availability`, `sort`, `page`, `limit` |
| GET | `/equipment/featured` | public | The 6 most rented approved items, using a MongoDB `$limit: 6` stage |
| GET | `/equipment/recent` | public | Recently added equipment |
| GET | `/equipment/categories` | public | Listings and lowest price per category |
| GET | `/equipment/owners` | public | Top verified owners |
| GET | `/equipment/stats` | public | Platform totals for the home page |
| GET | `/equipment/mine` | owner | The owner's equipment |
| GET | `/equipment/:id` | logged in | Equipment details with owner information |
| GET | `/equipment/:id/calendar` | logged in | Units free on each day |
| GET | `/equipment/:id/quote` | logged in | Availability and price for a date range |
| POST | `/equipment` | owner | Add equipment (status pending) |
| PATCH | `/equipment/:id` | owner of it, admin | Update equipment. An owner changing the name, description, photo, brand, model or category of an approved listing sends it back for review, and stock cannot drop below units already booked |
| DELETE | `/equipment/:id` | owner of it, admin | Delete equipment without active rentals |
| POST | `/bookings/checkout` | customer | Hold stock and create a Stripe Checkout session (at most 3 unpaid checkouts open per customer) |
| POST | `/bookings/confirm` | logged in, own booking | Confirm a paid session from the success page |
| GET | `/bookings/mine` | customer | The customer's rentals, paginated |
| GET | `/bookings/owner` | owner | Rentals of the owner's equipment, paginated |
| GET | `/bookings/:id` | customer, owner, admin | One booking |
| GET | `/bookings/:id/invoice` | customer, owner, admin | Invoice for a paid booking: invoice number, the booking, and the payment with its Stripe reference and refunded total |
| PATCH | `/bookings/:id/handover` | owner | Record handover with the renter's pickup code and photos, from 2 days before the start until the end date |
| PATCH | `/bookings/:id/return` | owner | Record return with the renter's return code; refund the deposit now, minus any damage claim, which is held for the renter to accept or dispute |
| POST | `/bookings/:id/claim` | customer | Accept or dispute a damage claim within 48 hours (`{ action: "accept" }` or `{ action: "dispute", reply, photos }`) |
| POST | `/bookings/:id/cancel` | customer, owner, admin | Cancel a confirmed rental: customers are refunded by policy, owner and admin cancellations refund in full |
| POST | `/stripe/webhook` | Stripe | Payment confirmation and expiry |
| GET, POST, DELETE | `/favorites` | customer | Favorite equipment |
| GET | `/favorites/ids` | customer | IDs of the customer's favorites, for heart buttons |
| POST | `/reviews` | customer | Review a completed rental |
| GET | `/reviews/latest`, `/reviews/equipment/:id` | public | Reviews |
| GET, PATCH | `/users/me` | logged in | Profile |
| POST | `/users/me/verification` | owner | Submit an NID or trade licence |
| GET, PATCH | `/admin/users`, `/admin/users/:id/role`, `/admin/users/:id/status` | admin | Users, roles and suspension. Listings of suspended or demoted owners are hidden and cannot be booked |
| GET | `/admin/users/:id` | admin | One user with their listings, recent rentals as renter and owner, spending and earnings |
| GET, PATCH | `/admin/verifications`, `/admin/users/:id/verification` | admin | Owner verification queue |
| GET, PATCH | `/admin/equipment`, `/admin/equipment/:id/status` | admin | All equipment, approve or reject |
| GET | `/admin/rentals` | admin | All rentals |
| GET | `/admin/disputes` | admin | Disputed claims and overdue returns, with each owner's claim record |
| PATCH | `/admin/disputes/:id` | admin | Decide a dispute: `{ keep, note }` where the owner keeps `keep` taka and the rest is refunded |
| PATCH | `/admin/rentals/:id/settle` | admin | Settle an overdue rental: `{ keep, note }` out of the deposit |
| GET | `/analytics/admin` | admin | Users, equipment, bookings, approvals, revenue, monthly statistics |
| GET | `/analytics/owner` | owner | Listed equipment, completed rentals, earnings, monthly earnings, utilisation |
| GET | `/insights?range=7d\|30d\|90d\|12m` | any role | Numbers for the chosen period with the period before and a series for sparklines, a "needs your attention" list and recent activity, shaped for the caller's role |
| GET | `/site` | public | Whether the site is in `demo` or `live` mode, and whether payments use Stripe test keys |
| PATCH | `/site` | admin | Switch between demo and live: `{ mode }` |
| POST | `/uploads/image` | rate limited | Upload an image to imgbb without exposing the API key |
| GET | `/cron/booking-status` | cron secret | Expire holds, accept unanswered claims, mark overdue returns and cancel rentals never handed over |
| GET | `/cron/daily` | cron secret | Update booking statuses, then rebuild the sample data around today |

</details>

Errors return `{ "message": "..." }` with a matching status code: 400 invalid input, 401 not logged in, 402 payment not completed, 403 wrong role, 404 not found, 409 conflict, 429 too many attempts, 502 image host error, 503 payments not configured.

## Rental types and categories

Every listing has one rental type. Daily, weekly and monthly rentals cover a date range and are priced by the number of days, weeks or months it spans, rounded up. Hourly rentals (an excavator with operator, a paddy thresher, a photo booth) take a single date and a number of hours from 1 to 12, are priced per hour, and block the item for that day.

Listings belong to one of fifteen categories: Event Equipment, Decoration & Party, Catering & Kitchen, Sound & Lighting, Power & Generators, Photography Equipment, Electronics, Construction Equipment, Vehicles & Transportation, Agriculture Equipment, Medical & Care, Camping & Outdoor, Sports & Fitness, Venues & Spaces, and Tools & DIY. Venues such as football fields and community halls are rented by the day. Owners can also propose a new category when creating or editing a listing; the name is cleaned and matched case-insensitively against existing categories, and it becomes public when an admin approves a listing in it. `/equipment/categories` returns the built-in categories followed by any owner categories that have approved listings.

## Demo and live

One admin switch (Admin dashboard > Overview, or `PATCH /site`) moves the whole site between demo and live. The mode is stored in the `meta` collection as `site-mode` and read through a 30 second cache.

- **Live** marks every sample listing and sample review with `sampleHidden`, so they leave browsing, search, the home page, favorites and booking, and their pages return 404. The demo accounts are signed out and the site refuses new demo sign-ins. Admin lists and analytics count only real records (`realOnly()` and `realPeople()` in `services/site.ts`). The nightly job keeps updating booking statuses but leaves the sample data alone.
- **Demo** removes `sampleHidden` again, so exactly what was hidden comes back, and the nightly sample refresh resumes.
- Sample records are the ones the seed created (`seed: true`) and anything the two demo accounts create while trying the site (`sampleRecord: true`, set when a demo account lists equipment, books or reviews, and copied onto the payment). That keeps a visitor's test booking out of the real numbers after going live.
- `npm run seed` hides the new sample data straight away if the site is live.
- `GET /site` also reports `testPayments`, worked out from the Stripe key itself (`sk_live_` or not), so the site never claims test mode with live keys or the reverse.

Going live for real also means switching Stripe to live keys and a live webhook, changing the admin password and deleting the demo accounts if they are no longer wanted.

## Dashboard insights

`GET /insights` serves the top of every overview page. For the chosen range it returns each number for this period and the one before (the site shows the change) and a series for the sparkline: daily for 7 and 30 days, weekly for 90 days and monthly for 12 months. Admins get revenue, new bookings, new people and new listings; owners get earnings, new bookings, unit days rented and new reviews; customers get spending, bookings and unit days rented. Money is card payments minus refunds, dated by payment. The same response lists what needs attention for that role (disputes, overdue returns, listings to review and owners to verify for admins; returns due, handovers, listings to fix and verification for owners; claims to answer, unpaid holds, returns, pickups and reviews to write for customers) and the latest activity. The dashboard sidebar uses the attention counts as badges.

Admin, owner and customer lists accept `sort` and `dir` (`asc` or `desc`) on top of their filters, checked against a fixed list of fields per list. Without `sort`, rental lists keep putting rentals that need action first.

## Performance

Both apps run in Vercel's Mumbai region (`bom1`), next to the database. Indexes are created by `npm run seed` and the nightly job rather than on every cold start. The equipment detail endpoint runs its lookups in parallel, the list works out today's availability only for the page being returned (unless the request filters by availability), `/insights` reads only the fields it needs, and browsers cache the CORS check for a day.

## Scheduled jobs

`updateBookingStatuses` expires abandoned payment holds and accepts damage claims left unanswered for 48 hours. For rentals whose end date passed more than three days ago, a rental that was handed over but never recorded as returned is marked overdue (the deposit stays held until the owner records the return or an admin settles it), and a rental that was never handed over (an owner no-show) is cancelled with a full refund. A payment that arrives after its hold expired is confirmed only if the stock is still free, otherwise it is refunded in full. Refunds reserve the amount atomically before calling Stripe with an idempotency key, so repeated requests cannot refund twice. It runs every 15 minutes with node-cron when the server runs as a long-lived process.

In production, Vercel Cron (`vercel.json`) calls `/cron/daily` every night at 2 am Dhaka time. It rebuilds the sample data relative to today, so the demo always has upcoming rentals, rentals out now and a current year of history, and then runs `updateBookingStatuses`. Sample listings and users keep the same IDs on every refresh, so links and favorites stay valid. Only sample records are replaced. Accounts, listings, bookings, payments and reviews created by real users are kept; their booked stock is reserved before the sample history is generated, and their reviews count towards ratings. The demo renter's favorites are reset. The same refresh runs locally with `npm run seed`.

## npm packages

| Package | Used for |
|---|---|
| `express`, `cors`, `dotenv` | The HTTP server, CORS and environment variables |
| `mongodb` | Database access, transactions and aggregations |
| `jose` | Verifying BetterAuth JWTs against the client's JWKS |
| `stripe` | Checkout sessions, webhooks and refunds |
| `zod` | Validating every request |
| `node-cron` | The scheduled booking status job |
| `typescript`, `tsx`, `@types/*` | Tooling |

## Running locally

```bash
npm install
cp .env.example .env
npm run dev
```

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `DB_NAME` | Database name, default `ayojon` |
| `CLIENT_URL` | Client URL, used for CORS, JWT verification and Stripe redirects |
| `STRIPE_SECRET_KEY` | Stripe secret key (test mode) |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the Stripe webhook endpoint |
| `IMGBB_API_KEY` | imgbb API key |
| `CRON_SECRET` | Secret for the cron endpoint |

`npm run seed` adds a year of sample listings, bookings, payments and reviews (run the client's `npm run demo-users` first). Everything it creates is marked `seed: true`, so real data is never touched.

## License

Copyright (c) 2026 Aksan Gony Alif. All rights reserved.

The source code is public so it can be read and reviewed. Copying, modifying, redistributing or running it, in whole or in part, needs written permission.
