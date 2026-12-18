# Stellar Wrapped — design

Date: 2026-12-18

## Intent

A Spotify-Wrapped-style year recap for the Stellar network. Someone pastes a
Stellar wallet address and gets their 2026 on-chain year played back as a
full-screen story: one bold idea per slide, music in the background, and a
share card at the end. It should feel fun and collectible, not like an
explorer page.

## Goals

- Paste a `G…` address (or a federated `name*domain.com` address) and get a
  wrap in seconds.
- Rich content: 14+ slides built from real Horizon data, each with one stat,
  one line of playful copy and one strong visual.
- Story mechanics: progress bars, tap left/right, hold to pause, arrow keys,
  auto-advance.
- Background music the owner supplies, started by the first tap (browsers
  block autoplay), with a mute toggle.
- Share: download/share the current slide or the final card as a PNG, and a
  shareable URL `/wrap/<address>` that opens straight into the story.
- Robust: clear states for bad input, unfunded/merged accounts, quiet years,
  huge accounts, rate limits and network errors.

## Non-goals

- Contract (`C…`) wraps. Horizon rejects contract IDs, public Soroban RPC keeps
  about 7 days of events, StellarExpert's API now returns 402, and
  stellarchain.io has no public API (its `robots.txt` disallows `/api/`). A
  contract address gets a friendly "wallets only for now" message.
- Muxed (`M…`) addresses: told to paste the base `G…` address.
- Wallet connect, accounts, a backend, a database.
- Per-address Open Graph images (needs a server; possible later).

## Anti-goals

- Looking like a block explorer or a dashboard.
- Stats that are wrong. Every number comes from Horizon and is labelled with
  what it counts. When we stop early on a huge account, we say so.
- Hammering Horizon: paginate with `limit=200`, stop at the 2026 boundary, cap
  pages.

## Constraints

- Planes and Prestige UI: only free components (no Pro license key yet). If a
  key appears, Pro pieces (Planes "Year in Review", Odometer, WebGL
  backgrounds; Prestige backgrounds) can be swapped in.
- Both libraries need React 19, Next.js App Router, Tailwind CSS v4, Motion,
  installed through the shadcn CLI.
- Horizon public limit: 3600 requests/hour per IP. Fetching runs in the
  visitor's browser, so the limit is per visitor.

## Approaches

1. **Client-only Next.js app, browser calls Horizon directly (picked).** No
   server, free to host, rate limit spread across visitors, shareable URL
   still works because the page fetches on load. Trade-off: no per-address
   social preview image.
2. Next.js server route that aggregates and caches. Protects the rate limit
   and allows OG images, but needs hosting with a cache and costs money for a
   seasonal app.
3. Hybrid: client fetch plus a server-only OG image route. Worth adding later
   if social previews matter.

## Design

### Stack

Next.js (App Router) + React 19 + TypeScript + Tailwind v4 + Motion. shadcn
initialised with the `@prestige` registry added. No Stellar SDK: plain `fetch`
against Horizon keeps the bundle small. `html-to-image` for PNG export.
Vitest for the stats engine.

### Look

Taken from the three reference images:

- Slides rotate through full-bleed palettes: black with neon green and
  violet; saturated yellow with red and teal; electric blue (#2310C8) with
  cream type; maroon with cream; hot pink with black.
- Heavy uppercase display headlines; huge tight lowercase type with inline
  coloured tiles for the kinetic slide (the "dress well / stay weird" image).
- Story chrome from image 1: segmented progress bar, logo top-left, close
  button top-right, round SHARE button bottom centre.
- Sparkles and stars as small decorative marks; tick-mark dial motif from
  image 2 for the persona slide.

### Data (Horizon, mainnet by default, testnet toggle)

- `GET /accounts/{id}`: balances, home domain, subentries, sequence.
- `GET /accounts/{id}/operations?order=desc&limit=200&join=transactions`:
  paged until the first record before 2026-01-01, capped at 50 pages
  (10,000 operations). Gives op types, timestamps, amounts, assets,
  counterparties, fees and memos.
- `GET /accounts/{id}/trades?order=desc&limit=200`: DEX trades, same paging.
- Account creation date: the `create_account` op that funded it (last page of
  operations ascending, one request).
- XLM/USD: `GET /trade_aggregations` XLM vs Circle USDC, daily buckets for 2026,
  to value XLM flows on the day they happened.
- Federation: `name*domain` resolved through the domain's `stellar.toml`
  `FEDERATION_SERVER`.

### Stats engine (pure functions, unit tested)

From the 2026 operations and trades: total operations and transactions, active
days, longest streak, busiest month/day/hour, a 365-day activity grid, sent vs
received per asset, top assets by volume, top counterparties, biggest single
payment, DEX trades and path payments, total fees paid, Soroban contract calls
and distinct contracts, trustlines added/removed, first and last operation of
the year, and a persona picked from these numbers.

### Slides (order; skipped when the data is empty)

1. Unwrap: Prestige Christmas Gift. Tapping the bow opens the year and starts
   the music.
2. Intro: "2026 on Stellar" in Planes Cinematic Text, address scrambles in.
3. Transactions: big rolling number, ripple grid behind it.
4. Active days and longest streak.
5. Year grid: 365-day heatmap, busiest day called out.
6. Busiest month: bar chart.
7. Clock: hour-of-day histogram, Night Owl / Early Bird label.
8. Top assets: Planes Cover Flow, one "album" per asset.
9. Kinetic type: blue slide, "send USDC / hold XLM / swap often / confuse
   whales" built from the user's real top actions, with coloured tiles.
10. Money moves: sent vs received.
11. Top counterparties: top 5 list, #1 as "on-chain bestie".
12. Biggest moment: largest payment as a Prestige Instant Photo.
13. Trader: DEX trades and path payments (skipped if none).
14. Soroban: contract calls and distinct contracts (skipped if none).
15. Fees: total fees in XLM and USD, with a playful comparison.
16. Persona: name, one-line description, tick-mark dial.
17. Final card: Prestige Membership Card "Stellar Pass 2026" with the key
    stats, Share PNG, copy link, replay.

A quiet year (no 2026 operations) gets a short wrap: account age, balances,
"see you in 2027".

### Flow and states

- Home: headline, address input, mainnet/testnet Planes Segmented Control,
  "Unwrap" button, sample-address chip.
- Loading: Planes Thinking Loader cycling "Reading ledgers", "Counting
  lumens", "Finding your bestie"; shows pages read.
- Errors: invalid address, contract address, muxed address, not found on this
  network (offer the other network), Horizon 429 (retry after), offline.
- Reduced motion: no auto-advance animation flourishes, slides still advance.

### Music

`public/audio/wrap-theme.mp3` (owner drops the file in). One `<audio>`
element, looped, starts on the unwrap tap, fades on pause, mute button in the
story chrome. Missing file fails silently.

## Left to the builder

Exact copy, fonts, per-slide timings, persona thresholds, comparison lines,
which free components need restyling to match the palettes.
