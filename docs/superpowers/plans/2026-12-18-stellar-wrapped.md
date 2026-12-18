# Stellar Wrapped Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A client-only Next.js app that turns a Stellar wallet's 2026 Horizon history into a full-screen, music-backed, shareable story.

**Architecture:** The browser fetches Horizon directly (accounts, operations joined with transactions, trades, XLM/USDC trade aggregations). A pure stats engine turns records into a `WrapStats` object. A story player renders one slide component per stat group, skipping empty ones.

**Tech Stack:** Next.js App Router, React 19, TypeScript, Tailwind v4, Motion, shadcn CLI with the `@prestige` registry and Planes free URLs, `html-to-image`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-stellar-wrapped-design.md`

## Global Constraints

- Wallet (`G…`) and federated (`name*domain`) addresses only. `C…` and `M…` get explanatory errors.
- Wrap year: `WRAP_YEAR = 2026`, window `2026-01-01T00:00:00Z` to now.
- Paging: `limit=200`, operations cap 50 pages (10,000 ops), trades cap 10 pages. When capped, `stats.truncated = true` and the UI says so.
- Only free Planes and Prestige components.
- Music file path: `public/audio/wrap-theme.mp3`, loop, starts on the unwrap tap, missing file fails silently.
- Respect `prefers-reduced-motion`.

## Review Focus

- Account with zero 2026 ops but older history: must show the quiet-year wrap, not crash or show zeros everywhere. Test: `computeStats` with empty ops returns `quiet: true`.
- Fees: a fee is counted once per transaction, and only when the account paid it (`fee_account ?? source_account`). Test: two ops in one tx, plus a tx paid by a sponsor, give the right total.
- Self-payments and path payments to self (arbitrage bots) must not count as both sent and received to a counterparty. Test: `from === to === me` is counted as a swap, not a counterparty.
- Unfunded / merged address (Horizon 404) and invalid address (400): error screens, not a spinner forever. Test: `parseAddress` cases; fetch layer maps 404 to `NotFoundError`.
- Horizon 429: wait `Retry-After` once, then surface a retry button.

---

## File Map

- `lib/stellar/address.ts`: `parseAddress(input) -> ParsedAddress`, `shortAddress(id)`.
- `lib/stellar/strkey.ts`: `encodeContractId(bytes32) -> string` (base32 + CRC16-XModem), `decodeScvAddress(b64)`, `decodeScvSymbol(b64)`.
- `lib/stellar/horizon.ts`: network URLs, `fetchAccount`, `fetchYearOperations`, `fetchYearTrades`, `fetchXlmUsdDaily`, `resolveFederation`, `fetchHomeDomains`, error classes.
- `lib/wrap/types.ts`: `HorizonOp`, `HorizonTrade`, `WrapStats` and friends.
- `lib/wrap/stats.ts`: `computeStats(input: StatsInput) -> WrapStats`.
- `lib/wrap/persona.ts`: `pickPersona(stats) -> Persona`.
- `lib/wrap/stats.test.ts`, `lib/stellar/address.test.ts`, `lib/stellar/strkey.test.ts`.
- `lib/wrap/use-wrap.ts`: `useWrap(address, network)` load state machine.
- `app/page.tsx` + `components/home/*`: landing form.
- `app/wrap/[address]/page.tsx`: wrap route (reads `?network=`).
- `components/story/story-player.tsx`, `progress-bars.tsx`, `music.tsx`, `share.tsx`.
- `components/slides/*.tsx`: one file per slide.

## Task 1: Scaffold

- [ ] `create-next-app` (TS, Tailwind, App Router, no src dir), `shadcn init`, add `@prestige` registry to `components.json`.
- [ ] Install free components: Prestige `christmas-gift`, `membership-card`, `instant-photo`, `stat-card`, `scramble-text`, `text-reveal`, `copy-button`, `shine-button`, `infinite-marquee`; Planes `cinematic-text`, `cover-flow`, `thinking-loader`, `ripple-grid`, `segmented-control`.
- [ ] Add `html-to-image`, `vitest`. `npm run build` passes.

## Task 2: Address + strkey

**Produces:** `parseAddress(input: string): { kind: 'account'|'federated'|'contract'|'muxed'|'invalid'; value: string }`; `encodeContractId(raw: Uint8Array): string`; `decodeScvAddress(b64: string): string | null`; `decodeScvSymbol(b64: string): string | null`.

- [ ] Tests: valid G (56 chars, base32) → account; lowercase/whitespace trimmed; `bob*lobstr.co` → federated; `C…` → contract; `M…` → muxed; `hello` → invalid; `decodeScvSymbol("AAAADwAAAAh0cmFuc2Zlcg==") === "transfer"`; `decodeScvAddress` of a contract ScVal yields a 56-char `C…` with valid checksum.
- [ ] Implement, tests pass.

## Task 3: Stats engine

**Consumes:** `HorizonOp` (fields seen in live data: `type`, `created_at`, `transaction_hash`, `source_account`, `from`, `to`, `amount`, `asset_type/code/issuer`, `source_amount`, `source_asset_*`, `funder`, `account`, `starting_balance`, `into`, `parameters`, `asset_balance_changes`, `trustor`, `limit`, `transaction.fee_charged/fee_account/source_account/memo`).
**Produces:** `computeStats({ account, ops, trades, xlmUsd, now }): WrapStats` with: `totalOps`, `totalTxs`, `activeDays`, `longestStreak {days,start,end}`, `daily: number[365|366]`, `monthly: number[12]`, `hourly: number[24]`, `busiestDay`, `busiestMonth`, `peakHour`, `sent/received: AssetAmount[]`, `topAssets` (by ops touching asset), `counterparties` (top 5 by interactions, excluding self), `biggestPayment`, `swaps` (path payments + trades count, top pair), `fees {stroops, xlm, usd}`, `soroban {calls, contracts, topContract, topFunction}`, `trustlines {added, removed}`, `firstOp`, `lastOp`, `opTypeCounts`, `usdMoved`, `quiet`, `truncated`, `persona`.

- [ ] Tests on a hand-built fixture (TZ=UTC): counts, streak across month boundary, fee rules above, self path payment counted as swap, biggest payment picks max USD value (XLM via price, USDC = 1), empty → `quiet`.
- [ ] Implement `computeStats` and `pickPersona` (rules ordered: Soroban Explorer, DEX Wizard, Night Owl, Big Spender, Collector (≥8 assets), Steady Stacker (streak ≥ 7), Lumen Lurker fallback).

## Task 4: Horizon client + useWrap

- [ ] `fetchYearOperations(id, net, onProgress)` pages desc with `join=transactions`, stops at first record older than year start or cap.
- [ ] `fetchYearTrades`, `fetchXlmUsdDaily` (resolution 86400000, USDC issuer `GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`), `resolveFederation`, `fetchHomeDomains(ids)`.
- [ ] 404 → `NotFoundError`, 429 → retry once after `Retry-After` then `RateLimitError`.
- [ ] `useWrap` returns `{ status: 'resolving'|'loading'|'ready'|'error', progress, stats, error }`.

## Task 5: Home + loading + errors

- [ ] Landing: big type headline, input, Segmented Control (Mainnet/Testnet), Unwrap button, sample chip. Submit routes to `/wrap/<address>?network=`.
- [ ] Loading: Thinking Loader with phases + ops counter. Errors: per error kind copy + actions (try other network, back).

## Task 6: Story player + slides + music + share

- [ ] Player: progress bars, tap zones, hold to pause, ←/→/Space, Esc closes, per-slide duration, auto-advance.
- [ ] Slides per spec order, each skipped when its data is empty.
- [ ] Music provider + mute toggle; Share: `toPng` of the slide node, `navigator.share` with file when available, else download.

## Task 7: Verify

- [ ] `npm test`, `npm run build`, run dev server, walk a real active mainnet address end to end, a quiet account, a contract address and a bad address.
