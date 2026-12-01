# AGENTS.md — E-Commerce Boilerplate

Architecture, tier model, domain invariants, client onboarding, and quality rules for **Antigravity** when customizing or extending this repository.

---

## 1. Tier Architecture

Single-codebase white-label e-commerce boilerplate for Philippine SMBs. All plans share the same storefront foundation and toggle capabilities via `tenant/store.config.ts` (`features.*`) and `/client/src/adapters/`.

1. **`basic` — Launching your brand online:** Static storefront reading from `tenant/fallback.catalog.json` (no backend/DB). Mobile-first Home, Catalog, Collections, PDP (sizes & colors), FAQ, Privacy, Terms, Cookie Notice, and 1-click Messenger/Viber inquiry buttons.
2. **`growth` — Managing daily orders and live stock (Current Baseline):** Everything in `basic`, plus persistent shopping bag, guest PH delivery checkout (shipping zones + optional store pickup, `ORD-XXXX`, optional post-checkout social forwarding), live MongoDB stock tracking (`Available`, `Low Stock`, `Sold Out`), JWT-protected `/admin` portal (orders, walk-in orders, products up to 8 photos, stock/thresholds, brand/CMS/menus/pickup settings, email previews), Resend order emails, Cloudflare Turnstile protection, and GA4/Meta Pixel hooks.
3. **`scale` — Automating payments and repeat orders (Future Upgrade Path):** Everything in `growth`, plus separate Storefront & Admin web apps, PayMongo online payments (GCash, Maya, GrabPay, cards, online banking) with automatic `Paid` status & stock updates, customer order tracking with courier links (J&T, LBC, Lalamove), and optional customer accounts.

_(Canonical plan copy & comparison matrix live in `tenant/store.config.ts` and render on `client/src/pages/PlansPage.tsx`.)_

---

## 2. Tech Stack & Directory Boundaries

- **Workspace:** npm scripts, `concurrently`, TypeScript 5.7.
- **Frontend (`/client`):** Vite 6, React 18, React Router v7, TailwindCSS 3, **shadcn/ui** (Radix UI), Zustand 5 (`localStorage` cart), `motion`, `sonner`, `lucide-react`, `@iconify/react`, `date-fns`, `react-day-picker`, `next-themes`.
- **Backend (`/server`):** Node.js, Express 4, `tsx`, Mongoose 8 (MongoDB), Zod 3, `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `helmet`, `cors`, `multer`, Cloudinary v2 (local fallback in dev), Resend API, Cloudflare Turnstile.
- **Shared (`/shared`):** Canonical TypeScript interfaces and DTOs.
- **Tenant Zone (`/tenant`):** The **only** directory edited per client (`store.config.ts`, `fallback.catalog.json`, `/assets`).

### Strict Boundary Rules

- **NEVER** hardcode client brand names, hex colors, phone numbers, social links, or copy in `/client/src` or `/server/src`. Source all branding from `tenant/store.config.ts` or `StoreContent` CMS.
- **NEVER** scatter `if (tier === 'basic')` checks in UI components. Use `storeConfig.features.*` or `/client/src/adapters/` (`catalogAdapter.ts` for JSON vs `GET /api/products`; `checkoutAdapter.ts` for social inquiry vs `useCartStore` + `POST /api/orders`).

---

## 3. UI & Styling Standards

- **shadcn/ui:** Primitives live in `/client/src/components/ui/`. Add new primitives via `npx shadcn@latest add ...` rather than hand-rolling modals, drawers, or dropdowns.
- **Theme Tokens:** Bind `tenant/store.config.ts` colors to shadcn CSS variables (`--background`, `--foreground`, `--primary`, `--secondary`, `--muted`, `--accent`, `--border`, `--radius`) at runtime.
- **Mobile-First (80%+ PH mobile traffic):** Storefront grids use `grid-cols-2 lg:grid-cols-4`. Interactive controls in Cart `Sheet`, PDP sticky CTA, and `/admin` must keep `min-h-[44px]` touch targets.

---

## 4. Core Domain Invariants

### Zero-Payment Scope (`growth`)

- **Do NOT** add payment gateways, QR code uploaders, or payment receipt modals in `growth`. Orders are created as `NEW_ORDER` via `POST /api/orders` with an auto-generated `orderNumber` (`ORD-XXXX`).

### Atomic Inventory Lifecycle

Every `Product` (and `Variant`, if `hasVariants: true`) tracks `stockCount` and `reservedCount`:

- **Available Stock:** `available = stockCount - reservedCount`.
- **Badge Mapping:** `<= 0` → `sold_out` (`variant="secondary"`, disables Add to Bag); `<= lowStockThreshold` → `low_stock` (`variant="outline"`, `"Only X Left"` if `showExactStockCount`); else `available`.
- **Atomic `$inc` Transitions:**
  1. `NEW_ORDER` placed: verify `available >= qty` for all items (reject entire order on any shortfall), then `reservedCount += qty`.
  2. `CONFIRMED`: `stockCount -= qty` and `reservedCount -= qty`.
  3. `CANCELLED`: from `NEW_ORDER` → `reservedCount -= qty`; from `CONFIRMED`/`PREPARING` → `stockCount += qty`.

---

## 5. Client Onboarding & Handoff

### New Client Setup

1. **Repo (1 Private Repo per Client):** Create from this repo via GitHub **Use this template** (`client-<slug>-store`). Pull future boilerplate updates via an `upstream` remote; keep client edits in `/tenant/`.
2. **Tenant Config & Catalog:** Update `tenant/store.config.ts` (`meta`, `theme.colors`, `tier`, `features`, `navigation`, `collections`, `sections`, `footer`, `analytics`), set `features.enableTierShowcase: false`, and populate `tenant/fallback.catalog.json` (`basic`) or `server/src/seeds/seedStore.ts` (`growth`).
3. **Day-1 Isolated Infrastructure:**
   - **Domain:** Register in the **client's own registrar** with delegate access for the agency (avoids 60-day ICANN locks).
   - **Cloudflare (DNS, Pages, Turnstile):** Create a **free Cloudflare account per client** and invite the agency as Admin. Host `/client` on Pages (`VITE_API_URL`, `VITE_TURNSTILE_SITE_KEY`) and create the Turnstile widget there.
   - **MongoDB Atlas:** Never share a database across clients. Use **1 Atlas Project per client** (or at minimum a dedicated DB + DB-scoped user).
   - **Render:** Deploy 1 Web Service per client via `render.yaml` (`region: singapore`) with unique `.env.example` vars (`MONGODB_URI`, generated `JWT_SECRET`, `CLIENT_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLOUDINARY_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `MERCHANT_ORDER_EMAIL`, `TURNSTILE_SECRET`, `TURNSTILE_HOSTNAMES` — never include `localhost` in prod).
   - **Cloudinary:** Use a **dedicated free account per client** so MongoDB image URLs (`res.cloudinary.com/<cloud_name>/...`) never need rewriting during handoff.
   - **Resend:** Verify the client's sending domain (`orders@<clientdomain>`) via SPF/DKIM in Cloudflare with a dedicated account or domain-scoped key.
4. **Domain Topology:** Storefront at `https://<clientdomain>` & `www.<clientdomain>` (Cloudflare Pages); API at `https://api.<clientdomain>` (`CNAME` → Render). Set `VITE_API_URL=https://api.<clientdomain>/api` and `CLIENT_ORIGIN=https://<clientdomain>`.
5. **Pre-Launch Checks:** Run `npm run typecheck`; confirm no template/prior-tenant strings remain; verify `GET /api/health`, `/admin` login, Turnstile validation, order emails, and `Sold Out` badge at `available === 0`.

### Agency-to-Client Handoff

1. Provision target MongoDB Atlas cluster, Render service (linked to client GitHub repo), and Resend key.
2. Pause `/admin` edits for 2–5 minutes, then run `mongodump --uri="<old>"` → `mongorestore --uri="<new>"`.
3. Point the new Render service to the new `MONGODB_URI`, smoke-test `/api/health`, `/api/products`, and `/admin`.
4. Switch `api.<clientdomain>` CNAME in Cloudflare to the new Render host, rotate `JWT_SECRET`, and have the client update `ADMIN_PASSWORD`.

---

## 6. Anti-AI-Slop & Code Quality Standards

### Anti-AI-Slop Rules

- **Visual Restraint:** Preserve the minimalist, high-contrast editorial look using existing theme tokens. **No** unsolicited gradients, neon accents, glassmorphism, heavy drop shadows, floating decorative blobs, sparkle icons (`✨` / `Sparkles`), or gratuitous bounce/pulse animations.
- **Plain, Human Copy:** Write clear, direct retail copy suited for Philippine shoppers. Avoid AI filler buzzwords (_"elevate"_, _"unleash"_, _"seamless"_, _"curated experience"_, _"revolutionize"_, _"crafted with passion"_, _"delve"_), exaggerated marketing fluff, and emoji clutter. Never fabricate real business policies, addresses, or testimonials—use clear placeholders in `/tenant/` or ask.
- **Surgical Edits:** Touch only what the task requires. Do not refactor unrelated code, rename working exports, add speculative abstractions/factories for one-off logic, or write obvious comments that restate the code.

### Code & Security Standards

- **Strict TypeScript:** No `any` in shared DTOs, Mongoose models, or Zustand stores.
- **API Contract & Validation:** Return `{ success: boolean, data?: T, message?: string }` from Express routes. Validate PH mobile numbers (`^(09|\+639)\d{9}$`), positive quantities, and required shipping fields on both client forms and Zod middleware.
- **Auth Boundaries:** Protect all `/api/admin/*` and mutating `/api/products` & `/api/content` routes with JWT HTTP-only cookie auth; keep `GET /api/products`, `GET /api/content`, and `POST /api/orders` public.
