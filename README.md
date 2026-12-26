# Lyvea Hair

The Lyvea Hair shop: a storefront, Paystack checkout, paid-order storage and
customer reviews. Hosted on Vercel from this repository. Every push to `main`
goes live, and every other branch gets its own preview address.

## What is where

- `public/index.html` and `public/media/`: the shop customers see.
- `server.js` and `routes/`: checkout, payment confirmation, reviews, currency.
- `schema/schema.sql`: the database tables.
- `docs/shop-rules.md`: decisions about prices, images, currency and reviews.

Prices live in both `public/index.html` / `public/media/pricing.js` and
`routes/_catalog.js`. Keep them in step.

## Settings (Vercel > Project > Settings > Environment Variables)

| Name | What it is |
| --- | --- |
| `PAYSTACK_SECRET_KEY` | From Paystack. Use the test key first, the live key only at switch-over. |
| `SITE_URL` | `https://www.lyveahair.co.ke`, with `www` and no trailing slash. The Paystack webhook must use the same address, because the version without `www` redirects. |
| `DATABASE_URL` | Added by Vercel when a Neon Postgres database is connected. |

Never commit real keys. After changing a setting, redeploy.

## First deployment

1. In Vercel, import this repository and deploy. The build settings come from
   `vercel.json`. The shop opens; checkout says it is not configured yet.
2. Connect a Neon Postgres database under Storage, then run
   `schema/schema.sql` once in Neon's SQL Editor. If you are moving existing
   orders and reviews, restore the export instead of running that file.
3. Add the settings above, with Paystack's **test** key, and redeploy.
4. In Paystack test mode, set the webhook to `<SITE_URL>/api/webhook`.
5. Place a test order and check that it appears in the `orders` table.
6. To switch over: copy the latest orders, change to the live key, set
   `SITE_URL` and Paystack's live webhook to the real domain, then point the
   domain at Vercel.

## Customer reviews

Reviews appear on the site as soon as they are submitted. To hide one, open the
`customer_reviews` table in Neon and change its `status` to `rejected`. Reviews
copied over as `pending` stay hidden until their `status` is `approved` and
`moderated_at` has a date.

## Run it on a computer

Node.js 22: `npm ci`, then `npm start`, then open http://localhost:5000.
Run the automated checks with `npm test`.
