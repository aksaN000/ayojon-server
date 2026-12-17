# Ayojon API

REST API for [Ayojon](https://github.com/aksaN000/ayojon-client), an equipment rental marketplace for Bangladesh. It handles listings, live availability, bookings, Stripe payments, deposits, reviews, favourites, role-based dashboards and analytics.

**Live site:** https://ayojon-rentals.vercel.app

**Live API:** https://ayojon-rentals-api.vercel.app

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
5. At return the owner refunds the deposit in full or keeps part of it with a reason; the refund goes through the Stripe refunds API.

`npm run test:race` fires 100 simultaneous booking requests for the same chairs and checks that exactly the available stock is booked: 0 double bookings.

## Endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/equipment` | public | Approved equipment with `search`, `category`, `district`, `rentalType`, `minPrice`, `maxPrice`, `availability`, `sort`, `page`, `limit` |
| GET | `/equipment/featured` | public | 6 approved items, using `.limit(6)` |
| GET | `/equipment/recent` | public | Recently added equipment |
| GET | `/equipment/categories` | public | Listings and lowest price per category |
| GET | `/equipment/owners` | public | Top verified owners |
| GET | `/equipment/stats` | public | Platform totals for the home page |
| GET | `/equipment/mine` | owner | The owner's equipment |
| GET | `/equipment/:id` | logged in | Equipment details with owner information |
| GET | `/equipment/:id/calendar` | logged in | Units free on each day |
| GET | `/equipment/:id/quote` | logged in | Availability and price for a date range |
| POST | `/equipment` | owner | Add equipment (status pending) |
| PATCH | `/equipment/:id` | owner of it, admin | Update equipment |
| DELETE | `/equipment/:id` | owner of it, admin | Delete equipment without active rentals |
| POST | `/bookings/checkout` | customer | Hold stock and create a Stripe Checkout session |
| POST | `/bookings/confirm` | customer | Confirm a paid session from the success page |
| GET | `/bookings/mine` | customer | The customer's rentals, paginated |
| GET | `/bookings/owner` | owner | Rentals of the owner's equipment, paginated |
| GET | `/bookings/:id` | customer, owner, admin | One booking |
| PATCH | `/bookings/:id/handover` | owner | Record handover with photos |
| PATCH | `/bookings/:id/return` | owner | Record return, settle the deposit and refund it |
| POST | `/bookings/:id/cancel` | customer, owner | Cancel and refund by policy |
| POST | `/stripe/webhook` | Stripe | Payment confirmation and expiry |
| GET, POST, DELETE | `/favorites` | customer | Favourite equipment |
| POST | `/reviews` | customer | Review a completed rental |
| GET | `/reviews/latest`, `/reviews/equipment/:id` | public | Reviews |
| GET, PATCH | `/users/me` | logged in | Profile |
| POST | `/users/me/verification` | owner | Submit an NID or trade licence |
| GET, PATCH | `/admin/users`, `/admin/users/:id/role`, `/admin/users/:id/status` | admin | Users, roles and suspension |
| GET, PATCH | `/admin/verifications`, `/admin/users/:id/verification` | admin | Owner verification queue |
| GET, PATCH | `/admin/equipment`, `/admin/equipment/:id/status` | admin | All equipment, approve or reject |
| GET | `/admin/rentals` | admin | All rentals |
| GET | `/analytics/admin` | admin | Users, equipment, bookings, approvals, revenue, monthly statistics |
| GET | `/analytics/owner` | owner | Listed equipment, completed rentals, earnings, monthly earnings, utilisation |
| POST | `/uploads/image` | rate limited | Upload an image to imgbb without exposing the API key |
| GET | `/cron/booking-status` | cron secret | Expire holds and close finished rentals |
| GET | `/cron/daily` | cron secret | Rebuild the sample data around today, then update booking statuses |

Errors return `{ "message": "..." }` with a matching status code (400, 401, 403, 404, 409).

## Rental types and categories

Every listing has one rental type. Daily, weekly and monthly rentals cover a date range and are priced by the number of days, weeks or months it spans, rounded up. Hourly rentals (an excavator with operator, a paddy thresher, a photo booth) take a single date and a number of hours from 1 to 12, are priced per hour, and block the item for that day.

Listings belong to one of fifteen categories: Event Equipment, Decoration & Party, Catering & Kitchen, Sound & Lighting, Power & Generators, Photography Equipment, Electronics, Construction Equipment, Vehicles & Transportation, Agriculture Equipment, Medical & Care, Camping & Outdoor, Sports & Fitness, Venues & Spaces, and Tools & DIY. Venues such as football fields and community halls are rented by the day. Owners can also propose a new category when creating or editing a listing; the name is cleaned and matched case-insensitively against existing categories, and it becomes public when an admin approves a listing in it. `/equipment/categories` returns the built-in categories followed by any owner categories that have approved listings.

## Scheduled jobs

`updateBookingStatuses` expires abandoned payment holds and closes rentals whose end date passed more than three days ago without a recorded return, refunding the customer's deposit in full. It runs every 15 minutes with node-cron when the server runs as a long-lived process.

In production, Vercel Cron (`vercel.json`) calls `/cron/daily` every night at 2 am Dhaka time. It rebuilds the sample data relative to today, so the demo always has upcoming rentals, rentals out now and a current year of history, and then runs `updateBookingStatuses`. Sample listings and users keep the same IDs on every refresh, so links and favourites stay valid. Accounts and listings created by real users are kept; bookings and favourites on sample listings are cleared with the rest of the sample data. The same refresh runs locally with `npm run seed`.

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
