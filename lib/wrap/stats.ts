import { decodeScvAddress, decodeScvSymbol } from "@/lib/stellar/strkey";
import { pickPersona } from "./persona";
import type {
  AssetAmount,
  AssetKey,
  HorizonAccount,
  HorizonOp,
  HorizonTrade,
  Movement,
  WrapStats,
} from "./types";

export const WRAP_YEAR = 2026;
export const USDC_ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
const USDC_KEY = `USDC:${USDC_ISSUER}`;
const DAY_MS = 86_400_000;

export interface StatsInput {
  account: string;
  ops: HorizonOp[];
  trades: HorizonTrade[];
  /** XLM close price in USD keyed by UTC day "YYYY-MM-DD". */
  xlmUsd: Record<string, number>;
  year?: number;
  truncated?: boolean;
  createdAt?: string;
  accountInfo?: HorizonAccount;
}

export function assetKey(type?: string, code?: string, issuer?: string): AssetKey {
  return !type || type === "native" ? "XLM" : `${code}:${issuer}`;
}

export function assetCode(key: AssetKey): string {
  return key === "XLM" ? "XLM" : key.split(":")[0];
}

function makePricer(xlmUsd: Record<string, number>) {
  const days = Object.keys(xlmUsd).sort();
  return (iso: string): number => {
    if (!days.length) return 0;
    const day = iso.slice(0, 10);
    if (xlmUsd[day] !== undefined) return xlmUsd[day];
    // Nearest earlier day, else the first one we have.
    let lo = 0;
    let hi = days.length - 1;
    let best = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (days[mid] <= day) {
        best = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return xlmUsd[days[best === -1 ? 0 : best]];
  };
}

const num = (s?: string) => (s ? Number.parseFloat(s) || 0 : 0);

/** Value flows into or out of `me` for one operation. Self-transfers produce none. */
function movementsOf(op: HorizonOp, me: string): Omit<Movement, "usd">[] {
  const at = op.created_at;
  const out: Omit<Movement, "usd">[] = [];
  const push = (asset: AssetKey, amount: number, direction: "in" | "out", counterparty: string | undefined, kind: string) => {
    if (amount > 0) out.push({ at, asset, code: assetCode(asset), amount, direction, counterparty, kind });
  };

  switch (op.type) {
    case "payment":
    case "path_payment_strict_send":
    case "path_payment_strict_receive": {
      if (op.from === me && op.to === me) break;
      const dest = assetKey(op.asset_type, op.asset_code, op.asset_issuer);
      if (op.from === me) {
        const src = op.type === "payment" ? dest : assetKey(op.source_asset_type, op.source_asset_code, op.source_asset_issuer);
        push(src, num(op.type === "payment" ? op.amount : op.source_amount), "out", op.to, op.type);
      } else if (op.to === me) {
        push(dest, num(op.amount), "in", op.from, op.type);
      }
      break;
    }
    case "create_account":
      if (op.funder === me) push("XLM", num(op.starting_balance), "out", op.account, op.type);
      else if (op.account === me) push("XLM", num(op.starting_balance), "in", op.funder, op.type);
      break;
    case "invoke_host_function":
      for (const c of op.asset_balance_changes ?? []) {
        const key = assetKey(c.asset_type, c.asset_code, c.asset_issuer);
        if (c.from === me && c.to !== me) push(key, num(c.amount), "out", c.to, "contract_transfer");
        else if (c.to === me && c.from !== me) push(key, num(c.amount), "in", c.from, "contract_transfer");
      }
      break;
  }
  return out;
}

/** Assets an operation touches, for "top assets" ranking. */
function assetsOf(op: HorizonOp): AssetKey[] {
  const keys = new Set<AssetKey>();
  if (op.asset_type) keys.add(assetKey(op.asset_type, op.asset_code, op.asset_issuer));
  if (op.source_asset_type) keys.add(assetKey(op.source_asset_type, op.source_asset_code, op.source_asset_issuer));
  if (op.selling_asset_type) keys.add(assetKey(op.selling_asset_type, op.selling_asset_code, op.selling_asset_issuer));
  if (op.buying_asset_type) keys.add(assetKey(op.buying_asset_type, op.buying_asset_code, op.buying_asset_issuer));
  for (const c of op.asset_balance_changes ?? []) keys.add(assetKey(c.asset_type, c.asset_code, c.asset_issuer));
  if (op.type === "create_account") keys.add("XLM");
  // Pool share trustlines are not assets people recognise.
  keys.delete("undefined:undefined");
  return [...keys].filter((k) => !k.startsWith("undefined"));
}

function argmax(values: number[]): number {
  let best = -1;
  values.forEach((v, i) => {
    if (v > 0 && (best === -1 || v > values[best])) best = i;
  });
  return best;
}

function tally<K>(map: Map<K, number>, key: K, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

export function computeStats(input: StatsInput): WrapStats {
  const me = input.account;
  const year = input.year ?? WRAP_YEAR;
  const yearStart = Date.UTC(year, 0, 1);
  const daysInYear = (Date.UTC(year + 1, 0, 1) - yearStart) / DAY_MS;
  const price = makePricer(input.xlmUsd);
  const usd = (key: AssetKey, amount: number, iso: string) =>
    key === "XLM" ? amount * price(iso) : key === USDC_KEY ? amount : 0;

  const ops = input.ops
    .filter((o) => {
      const t = Date.parse(o.created_at);
      return t >= yearStart && t < Date.UTC(year + 1, 0, 1);
    })
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const trades = input.trades.filter((t) => Date.parse(t.ledger_close_time) >= yearStart);

  const daily = new Array<number>(daysInYear).fill(0);
  const monthly = new Array<number>(12).fill(0);
  const hourly = new Array<number>(24).fill(0);
  const txs = new Set<string>();
  const opTypeCounts: Record<string, number> = {};
  const assetOps = new Map<AssetKey, number>();
  const assetVolume = new Map<AssetKey, number>();
  const sent = new Map<AssetKey, AssetAmount>();
  const received = new Map<AssetKey, AssetAmount>();
  const cps = new Map<string, { count: number; sentUsd: number; receivedUsd: number }>();
  const contracts = new Map<string, number>();
  const functions = new Map<string, number>();
  const feeTxs = new Set<string>();
  const movements: Movement[] = [];
  let feeStroops = 0;
  let feePaidTxs = 0;
  let feeUsd = 0;
  let pathPayments = 0;
  let selfSwaps = 0;
  let offers = 0;
  let lpOps = 0;
  let sorobanCalls = 0;
  let added = 0;
  let removed = 0;

  for (const op of ops) {
    const d = new Date(op.created_at);
    const dayIdx = Math.min(daysInYear - 1, Math.max(0, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - yearStart) / DAY_MS)));
    daily[dayIdx]++;
    monthly[d.getMonth()]++;
    hourly[d.getHours()]++;
    txs.add(op.transaction_hash);
    opTypeCounts[op.type] = (opTypeCounts[op.type] ?? 0) + 1;

    const tx = op.transaction;
    if (tx && !feeTxs.has(op.transaction_hash)) {
      feeTxs.add(op.transaction_hash);
      if ((tx.fee_account ?? tx.source_account) === me) {
        const stroops = num(tx.fee_charged);
        feeStroops += stroops;
        feePaidTxs++;
        feeUsd += (stroops / 1e7) * price(op.created_at);
      }
    }

    for (const key of assetsOf(op)) tally(assetOps, key);

    if (op.type.startsWith("path_payment")) {
      pathPayments++;
      if (op.from === me && op.to === me) selfSwaps++;
    } else if (op.type.includes("offer")) offers++;
    else if (op.type.startsWith("liquidity_pool")) lpOps++;
    else if (op.type === "change_trust" && (op.trustor ?? op.source_account) === me) {
      if (num(op.limit) === 0) removed++;
      else added++;
    } else if (op.type === "invoke_host_function") {
      sorobanCalls++;
      if (op.function?.includes("InvokeContract") && op.parameters?.length) {
        const c = decodeScvAddress(op.parameters[0].value);
        if (c) tally(contracts, c);
        const fn = op.parameters[1] && decodeScvSymbol(op.parameters[1].value);
        if (fn) tally(functions, fn);
      }
    } else if (op.type === "account_merge" && op.into && op.into !== me) {
      const cp = cps.get(op.into) ?? { count: 0, sentUsd: 0, receivedUsd: 0 };
      cp.count++;
      cps.set(op.into, cp);
    }

    for (const m of movementsOf(op, me)) {
      const mv: Movement = { ...m, usd: usd(m.asset, m.amount, m.at) };
      movements.push(mv);
      tally(assetVolume, mv.asset, mv.amount);
      const book = mv.direction === "out" ? sent : received;
      const row = book.get(mv.asset) ?? { key: mv.asset, code: mv.code, amount: 0, usd: 0 };
      row.amount += mv.amount;
      row.usd += mv.usd;
      book.set(mv.asset, row);
      if (mv.counterparty && mv.counterparty !== me) {
        const cp = cps.get(mv.counterparty) ?? { count: 0, sentUsd: 0, receivedUsd: 0 };
        cp.count++;
        if (mv.direction === "out") cp.sentUsd += mv.usd;
        else cp.receivedUsd += mv.usd;
        cps.set(mv.counterparty, cp);
      }
    }
  }

  const pairs = new Map<string, number>();
  for (const t of trades) {
    const base = assetKey(t.base_asset_type, t.base_asset_code, t.base_asset_issuer);
    const counter = assetKey(t.counter_asset_type, t.counter_asset_code, t.counter_asset_issuer);
    tally(pairs, `${assetCode(base)}/${assetCode(counter)}`);
  }

  let longest = { days: 0, start: undefined as string | undefined, end: undefined as string | undefined };
  let run = 0;
  const dateOf = (i: number) => new Date(yearStart + i * DAY_MS).toISOString().slice(0, 10);
  daily.forEach((v, i) => {
    run = v > 0 ? run + 1 : 0;
    if (run > longest.days) longest = { days: run, start: dateOf(i - run + 1), end: dateOf(i) };
  });

  const sortDesc = <T,>(arr: T[], by: (x: T) => number) => [...arr].sort((a, b) => by(b) - by(a));
  const sentArr = sortDesc([...sent.values()], (a) => a.usd || a.amount);
  const receivedArr = sortDesc([...received.values()], (a) => a.usd || a.amount);
  const sentUsd = sentArr.reduce((s, a) => s + a.usd, 0);
  const receivedUsd = receivedArr.reduce((s, a) => s + a.usd, 0);
  const bd = argmax(daily);
  const bm = argmax(monthly);
  const ph = argmax(hourly);
  const topContract = sortDesc([...contracts.entries()], (e) => e[1])[0];
  const topFunction = sortDesc([...functions.entries()], (e) => e[1])[0];
  const topPair = sortDesc([...pairs.entries()], (e) => e[1])[0];
  const latestIso = ops.at(-1)?.created_at ?? new Date().toISOString();

  const base: Omit<WrapStats, "persona"> = {
    account: me,
    year,
    quiet: ops.length === 0,
    truncated: input.truncated ?? false,
    createdAt: input.createdAt,
    homeDomain: input.accountInfo?.home_domain,
    balances: sortDesc(
      (input.accountInfo?.balances ?? [])
        .filter((b) => b.asset_type !== "liquidity_pool_shares")
        .map((b) => {
          const key = assetKey(b.asset_type, b.asset_code, b.asset_issuer);
          const amount = num(b.balance);
          return { key, code: assetCode(key), amount, usd: usd(key, amount, latestIso) };
        }),
      (a) => a.usd || a.amount / 1e9,
    ),
    totalOps: ops.length,
    totalTxs: txs.size,
    activeDays: daily.filter((v) => v > 0).length,
    longestStreak: longest,
    daily,
    monthly,
    hourly,
    busiestDay: bd >= 0 ? { date: dateOf(bd), count: daily[bd] } : undefined,
    busiestMonth: bm >= 0 ? { month: bm, count: monthly[bm] } : undefined,
    peakHour: ph >= 0 ? { hour: ph, count: hourly[ph] } : undefined,
    sent: sentArr,
    received: receivedArr,
    sentUsd,
    receivedUsd,
    usdMoved: sentUsd + receivedUsd,
    topAssets: sortDesc([...assetOps.entries()], (e) => e[1])
      .slice(0, 8)
      .map(([key, n]) => ({ key, code: assetCode(key), issuer: key === "XLM" ? undefined : key.split(":")[1], ops: n, volume: assetVolume.get(key) ?? 0 })),
    distinctAssets: assetOps.size,
    counterparties: sortDesc([...cps.entries()], (e) => e[1].count)
      .slice(0, 5)
      .map(([address, v]) => ({ address, ...v })),
    distinctCounterparties: cps.size,
    biggestMove: [...movements].sort((a, b) => b.usd - a.usd || b.amount - a.amount)[0],
    swaps: { pathPayments, selfSwaps, trades: trades.length, offers, lpOps, topPair: topPair?.[0], total: pathPayments + offers + lpOps },
    fees: { stroops: feeStroops, xlm: feeStroops / 1e7, usd: feeUsd, txs: feePaidTxs },
    soroban: {
      calls: sorobanCalls,
      contracts: contracts.size,
      topContract: topContract && { id: topContract[0], calls: topContract[1] },
      topFunction: topFunction && { name: topFunction[0], calls: topFunction[1] },
    },
    trustlines: { added, removed },
    firstOp: ops[0] && { at: ops[0].created_at, type: ops[0].type },
    lastOp: ops.at(-1) && { at: ops.at(-1)!.created_at, type: ops.at(-1)!.type },
    opTypeCounts,
  };
  return { ...base, persona: pickPersona(base) };
}
