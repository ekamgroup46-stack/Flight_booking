# Ekam — multi-modal travel booking

**Ekam** (एकम्, Sanskrit for *one*) is one place to search, compare and book **flights, trains, buses, cabs and cargo**.
This repository holds the website and, in [`backend/`](backend/README.md), its API and database. The website runs in
**demo mode** by default (mock data in the browser, no backend needed) or against the API. No live supplier APIs,
payment gateway or SMS provider are connected yet.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build to dist/
npm run preview    # serve the production build
npm run lint       # oxlint (incl. React hooks / compiler rules)
```

Requires Node 20+ (built and tested on Node 24).

---

## What's in it

| Area | Route | Highlights |
|---|---|---|
| Home | `/` | Airliner hero with the flight search (shared with `/flights`), split-flap departure board, destinations index, offers, "Why Ekam", popular-routes board, stories |
| Flights | `/flights`, `/flights/results` | Fare-hint calendar, 30-day "when to fly" chart, round trips (outbound → return), Saver / Flexi / Super Flexi fares, filters & sorts |
| Trains | `/trains`, `/trains/results` | Class tiles with AVL / RAC / WL + confirmation chance, quotas incl. Tatkal, route & halts drawer, PNR & live-status tools |
| Buses | `/buses`, `/buses/results` | Lazy-loaded seat maps (2+1 sleeper decks, 2+2 seaters), women-reserved seats, boarding/dropping points |
| Cabs | `/cabs`, `/cabs/results` | Airport, hourly rental, outstation one-way & round trip; route map; inclusions/exclusions |
| Cargo | `/cargo`, `/cargo/quotes`, `/cargo/track` | Volumetric vs chargeable weight, air/surface/rail/PTL/FTL quotes with CO₂, pickup slots, tracking timeline |
| Checkout | `/checkout` | One generic flow for every service: details → extras & coupons → payment (UPI / card / net banking / wallet), 15-min fare hold |
| Confirmation | `/booking/:id/confirmed` | Boarding-pass ticket, add-to-calendar (.ics), print/PDF, share |
| My bookings | `/bookings` | Upcoming / completed / cancelled, ticket view, cancellation with refund quote |
| Other | `/offers`, `/login`, `/signup`, `/support`, `/about`, `/contact`, `/policies/booking`, `/terms`, `/privacy`, 404 | |

Every data view has **loading skeletons, empty states and error states with retry**. Search state lives in the URL, so
results pages are shareable and survive refresh.

### Demo tips

| Try | How |
|---|---|
| Error states | Append `?simulate=error` to any URL (or set `VITE_MOCK_FAILURE_RATE`) |
| Payment decline | Card number ending in **0002**, e.g. `4000 0000 0000 0002`. `4111 1111 1111 1111` succeeds |
| Login | Mobile OTP is **123456** in demo mode and with a backend on your machine; the live site takes a private test code until SMS is connected. In demo mode email login accepts any 6+ character password |
| Coupons | `EKAMFIRST`, `FLYHIGH`, `WINTER25`, `RAILJOY`, `NIGHTOWL`, `RIDE150`, `ROADTRIP`, `SHIPSMART`, `UPIFAST` (each validates service, tags and minimum amount) |
| Tracking | `EKC204611238`, `EKC981200457`, `EKC550019874` — or the tracking ID of a cargo booking you make |
| Reset demo data | Clear site data (localStorage keys start with `ekam.`) |

---

## Design system

The identity borrows from **transit wayfinding**: every service is a metro-style *line* with its own colour, and the
interface accent re-points to that line on each service page (`[data-service]` in `src/styles/tokens.css`).

| Line | Colour | | Line | Colour |
|---|---|---|---|---|
| Flights | `#2f6bff` | | Cabs | `#ffc21a` (dark text) |
| Trains | `#e4473b` | | Cargo | `#7b5cff` |
| Buses | `#0e9f6e` | | Brand signal | `#ff7a35` (logo dot, live indicators) |

- **Type:** Geist (UI), Instrument Serif italic (editorial accents only), Geist Mono (times, codes, PNRs) — self-hosted via Fontsource.
- **Motifs:** route lines with station dots, the five-line bundle, split-flap characters, ticket stubs with notches (CSS masks).
- **Fixed backdrop + glass:** one flight photograph (`HERO_IMAGE` in `config/services.ts`) is fixed behind the whole site (`components/layout/Backdrop.tsx`). Heroes are transparent over it; page content rides on a glossy frosted `GlassSheet`. A pre-blurred copy of the photo fades in as the sheet rises, so the glass looks frosted without per-frame backdrop blur.
- **Dark glass theme:** no opaque white backgrounds. Text, hairlines and the light neutral ramp (`--ink-50…700`) are translucent white; cards use the glossy `--surface` gradient with specular edges (`--sh-*`); fields use `--field`; popovers, menus and dialogs use denser `--glass-pop`. The pearl `primary` button is the one bright control.
- **Mobile dock:** below 1080px the five services live in a fixed glossy dock at the bottom of the screen (`components/layout/BottomNav`); `--bottom-nav-h` reserves space for it.
- Components live in `src/components` (UI kit, brand, layout, search, results). Tokens in `src/styles/tokens.css`.
- **Layout:** fluid full-width pages with a 10% side gap from 1280px up, tapering smoothly to 20px on phones (`--gutter` in `tokens.css`).
- **Motion:** page-enter transitions (`app/RootLayout`), inertial smooth scrolling via Lenis (`lib/smoothScroll.ts`, paused while dialogs are open), scroll-driven hero parallax, media and section reveals (`data-reveal`, `data-reveal-media`), a reading-progress line and a back-to-top button (`components/layout/ScrollUI`).
- Motion respects `prefers-reduced-motion`; focus states, ARIA tabs/combobox/dialog patterns and keyboard navigation are built in.

---

## Architecture

```
src/
  app/            router (lazy, code-split pages), providers, root layout, error boundary
  config/         app.config.ts (env, brand, booking rules) · services.ts (service registry) · routes.ts
  lib/            api/ (http client, mock transport, mock tables), dates, format, validation, files (.ics)
  services/       one module per domain — the only place that knows about APIs
    <service>/    types.ts · api.ts (fetchers + React Query hooks) · mock.ts · query.ts (URL ⇄ params)
                  filters.ts · checkout.ts (selection → CheckoutItem)
    bookings/     booking contract, pricing, mock backend · offers/ · auth/ · locations/ · support/
    account/      the account on the backend (not used in demo mode)
  store/          Zustand: checkout draft (sessionStorage), auth session, account stores, recent searches, toasts
  content/        marketing copy & editorial data (CMS-ready, typed)
  components/     reusable UI — ui/, brand/, layout/, search/, results/, offers/, journeys/
  features/       pages, grouped by feature (home, flights, trains, buses, cabs, cargo, checkout, bookings, …)
```

**Data flow:** page → React Query hook → `services/<domain>/api.ts` → `mockResponse()` *or* `http.get/post()`.
The mock transport simulates latency, cancellation and failures, so UI states behave exactly as they will in production.

**One checkout for five services.** Each service converts its selection into a `CheckoutItem`
(`src/services/bookings/types.ts`) — itinerary segments, fare lines, add-ons, passenger requirements, policy and coupon
tags. Checkout, confirmation and My Bookings only ever read that contract, so adding a sixth service means writing one
adapter, not a new checkout. Totals are computed in one place (`services/bookings/pricing.ts`).

### Running with the backend

```bash
cd backend && npm install && npm run dev     # the API on http://127.0.0.1:8080
```

Put `VITE_USE_MOCKS=false` in `.env.local` at the top of the repository and run `npm run dev` in a second terminal:
`/api` is passed on to the API. Bookings, login, wallet, travellers, fare locks, alerts and notifications then live
in its database instead of this browser. Endpoints, settings and the rules the server enforces are in
[`backend/README.md`](backend/README.md).

The live website works the same way: it is on Cloudflare (`wrangler.jsonc`), and `cloudflare/worker.js` passes `/api` on
to the backend in AWS.

- `lib/api/http.ts` is the only place that calls `fetch`. Errors are `{ message, code }`, normalised into `ApiError`,
  which every error state renders.
- Each `checkout.ts` adds a `source` to its `CheckoutItem` (the search and the chosen ids). The API rebuilds the item
  and its price from it, so a price changed in the browser is refused.
- `store/account.ts` keeps the wallet, travellers, fare-lock, alert and notification stores in step with
  `GET /account`; `app/liveSession.ts` reloads them when someone logs in or out.

---

## Before launch

- Replace placeholder brand contact details in `src/config/app.config.ts`.
- Policy pages (`src/content/legal.ts`) are template copy — have them reviewed by legal counsel.
- Airlines are real carrier names, but every schedule, flight number and fare is mock data; bus operators are fictional; the QR on tickets is decorative.
- Photography is from [Unsplash](https://unsplash.com) under the Unsplash License, stored in `public/images/`.
