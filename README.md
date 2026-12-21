# Clean Spares

Mobile-first e-commerce site for **Clean Spares**, a vehicle spare parts business in Nairobi. It sells genuine (OEM) and quality aftermarket parts for Toyota, Nissan, Mazda, Subaru, Honda, Mitsubishi and Isuzu.

**Stack:** Next.js 16 (App Router, server components) · TypeScript · Tailwind CSS v4 · Supabase (Postgres, Auth, Storage, Edge Functions)

---

## Quick start (demo mode)

```bash
npm install
npm run dev        # http://localhost:3000
```

If no Supabase keys are set, the site runs in **demo mode** on the 40 sample products in `data/seed.json`:

- Orders, part requests and trade applications are stored in memory and reset when the server restarts.
- `/admin` is open so you can look around.
- On `/trade` you can **preview trade pricing**.

A yellow banner at the top of every page shows when demo mode is on.

## Going live with Supabase

1. **Create a Supabase project** (region: `eu-west` or the closest one to Kenya).
2. **Set up the database.** The quickest way is to paste `supabase/setup-all.sql` into **SQL Editor → Run**. It contains the schema, security rules, storage buckets and sample data. With the CLI instead: `supabase link --project-ref <ref>`, `supabase db push`, then run `supabase/seed.sql`.
3. **Sample data.** If you edit `data/seed.json`, regenerate the seed with `npm run seed:sql`.
4. **Set environment variables.** Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server only)
   - `NEXT_PUBLIC_SITE_URL`
   - `NEXT_PUBLIC_WHATSAPP_NUMBER` (format `2547XXXXXXXX`)
   - `NEXT_PUBLIC_MPESA_TILL`
   - `NEXT_PUBLIC_STORE_PHONE`
   - `NEXT_PUBLIC_STORE_EMAIL`
5. **Configure Auth.** Enable Email. For phone login, also enable Phone with an SMS provider (Africa's Talking via a hook, Twilio, etc.). Add `https://<your-domain>/auth/callback` to the redirect URLs.
6. **Create the first admin.** Sign up on the site, then run this in the SQL editor:
   ```sql
   update profiles set role = 'admin' where email = 'you@example.com';
   ```
7. **Deploy the edge functions:**
   ```bash
   supabase functions deploy notify-admin mpesa-stk-push mpesa-callback
   supabase secrets set RESEND_API_KEY=... ADMIN_EMAIL=... RESEND_FROM="Clean Spares <orders@yourdomain>"
   ```
8. **Deploy the site.** See *Deploying to Cloudflare Workers* below. It also runs on Vercel or any Node host with `npm run build:next && npm start`.

## Deploying to Cloudflare Workers

The repo is set up for Cloudflare Workers through the OpenNext adapter (`wrangler.jsonc`, `open-next.config.ts`). The Worker is named `spareparts`.

Cloudflare's default settings work as they are:

| Setting | Value |
|---|---|
| Build command | `npm run build` (runs the OpenNext build, which calls `npm run build:next`) |
| Deploy command | `npx wrangler deploy` |

The Worker is about 2.5 MB gzipped, which fits the free plan's 3 MB limit.

Environment variables:
- **Build variables** (Settings → Build → Variables): every `NEXT_PUBLIC_*` value, because Next.js bakes these into the build.
- **Runtime variables and secrets** (Settings → Variables and Secrets): the same `NEXT_PUBLIC_*` values plus `SUPABASE_SERVICE_ROLE_KEY` (as a secret) and `MPESA_ENABLED`.

To test locally in the Workers runtime, run `npm run preview`. To deploy from your machine, run `npm run deploy` (needs `wrangler login`).

If you rename the Worker, change **both** `name` and the `WORKER_SELF_REFERENCE` service in `wrangler.jsonc`.

Demo mode keeps orders in memory. On Workers that memory isn't shared between requests handled by different instances, so connect Supabase before taking real orders.

## M-Pesa (next step)

Payments are isolated in **`src/lib/payments/mpesa.ts`**.

How it works today:
- Checkout creates the order with status **`awaiting_payment`**.
- The customer sees Buy Goods Till instructions.

To connect Daraja:
1. Fill in the `MPESA_*` secrets for the `mpesa-stk-push` edge function.
2. Point the callback URL at `mpesa-callback`.
3. Set `MPESA_ENABLED=true`.

Once connected, the STK push amount is always read from the order in the database. The callback marks the order paid and moves it to **Received**.

## Features

- **Shop by vehicle (My Garage).**
  - Pick Make → Model → Year → Engine (the engine choice is shown with its chassis code).
  - The choice is stored in a cookie, so pages render fitment on the server.
  - Products show "Fits your Toyota Fielder 2012" or a "May not fit" warning.
  - You can filter to fitting parts only.
  - Saved vehicles sync to the customer's account.
- **Search** by part name, brand, OEM number, model, or chassis/frame number prefix (`NZE141`, `NZE141-6012345`).
- **SEO URLs**, for example:
  - `/parts/toyota/fielder/brake-pads`
  - `/parts/toyota/fielder/brakes`
  - `/parts/brakes`
  - `/product/<slug>`
- **SEO extras:** per-page meta tags, Product JSON-LD, dynamic Open Graph images, `sitemap.xml` and `robots.txt`.
- **Catalogue:**
  - Filters: fit, category, brand, grade, price, in stock.
  - Sorting and pagination.
  - 2-column cards on mobile.
- **Product page:**
  - Gallery, grade and stock badges, quantity selector.
  - Add to cart, Buy now, and Order on WhatsApp (pre-filled with the product, quantity and vehicle).
  - Tabs for specifications, compatible vehicles and warranty.
  - Frequently bought together, and related parts.
- **Cart and checkout:**
  - Guest checkout.
  - Kenyan phone validation (07XX / 01XX / +254).
  - Four delivery options with their fees.
  - M-Pesa or pay on delivery (Nairobi only).
  - Promo codes. Samples: `KARIBU10` (10% off over Ksh 3,000) and `GARAGE500` (Ksh 500 off over Ksh 5,000).
  - **Prices are recalculated in the database** by the `place_order()` function, never trusted from the browser.
- **Orders:**
  - Confirmation page.
  - Tracking by order number + phone: Received → Confirmed → Packed → Dispatched → Delivered.
- **Part requests:** photo upload goes to a private storage bucket, and the admin is notified.
- **Trade accounts:**
  - Garages apply and admins approve.
  - Trade prices live in a separate table (`product_trade_prices`) that only trade and admin users can read.
- **Customer accounts:**
  - Sign in with phone (SMS code) or email.
  - Order history with reorder, saved vehicles, saved addresses.
- **Admin dashboard (`/admin`):**
  - Sales overview, top sellers, low-stock alerts.
  - Orders: filter, status updates, printable packing slips.
  - Products: create and edit with image upload, trade price, stock and fitment multi-select.
  - CSV import and export (upsert by part number).
  - Part requests inbox (New / Quoted / Won / Lost).
  - Customers and trade approvals, vehicles list.
- **Light and dark mode.** Brand colours: graphite `#141414`, red `#C8102E`, yellow `#FFD84A`. Fonts: Archivo and Inter, self-hosted.

## Performance notes

- Server-rendered pages.
- Self-hosted variable fonts.
- Lightweight SVG part illustrations as placeholders until you upload real photos.
- Images are lazy-loaded.
- The public catalogue is cached in memory for 60 seconds, so catalogue pages typically render in about 10–30 ms on the server.
- If the range grows beyond a few thousand SKUs, move the filters in `queryProducts()` (`src/lib/catalog.ts`) into SQL.

## Project layout

```
src/app/(store)/      storefront pages
src/app/admin/        admin dashboard + server actions
src/app/actions/      checkout, requests, account actions
src/lib/              data layer (catalog, orders, admin-data), config, payments/mpesa.ts
supabase/migrations/  schema, RLS, place_order / track_order RPCs, storage buckets
supabase/functions/   mpesa-stk-push, mpesa-callback, notify-admin
data/seed.json        sample catalogue (used by demo mode and seed.sql)
```

## CSV import format

The columns are:

`part_number, name, slug, brand, category, grade, price, trade_price, compare_at_price, stock_qty, low_stock_threshold, warranty_months, oem_numbers, fitment, universal, images, description, specs, is_active`

- List fields (`oem_numbers`, `fitment`, `images`) are separated with `|`.
- `fitment` uses chassis codes, for example `NZE141|NZE161`.
- `specs` uses `Key=Value|Key=Value`.

To get a starting file, go to **Admin → Import / export → Download template**.

## Placeholders to replace

- WhatsApp number: `NEXT_PUBLIC_WHATSAPP_NUMBER`
- M-Pesa till: `NEXT_PUBLIC_MPESA_TILL`
- Shop address and social links: `src/lib/config.ts`
- Policy wording on the Returns, Privacy and Terms pages. Have these reviewed for your business.
