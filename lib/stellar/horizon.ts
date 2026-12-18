import { USDC_ISSUER, WRAP_YEAR } from "@/lib/wrap/stats";
import type { HorizonAccount, HorizonOp, HorizonTrade, Network } from "@/lib/wrap/types";

export const HORIZON: Record<Network, string> = {
  public: "https://horizon.stellar.org",
  testnet: "https://horizon-testnet.stellar.org",
};

export const OPS_PAGE_CAP = 50;
export const TRADES_PAGE_CAP = 10;
const PAGE = 200;

export type HorizonErrorKind = "not_found" | "rate_limited" | "bad_request" | "network" | "server";

export class HorizonError extends Error {
  constructor(
    public kind: HorizonErrorKind,
    message: string,
  ) {
    super(message);
  }
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(signal.reason);
    });
  });

async function getJson<T>(url: string, signal?: AbortSignal, retried = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new HorizonError("network", "Couldn't reach Stellar. Check your connection and try again.");
  }
  if ((res.status === 429 || res.status >= 500) && !retried) {
    const wait = res.status === 429 ? Math.min(10, Number(res.headers.get("Retry-After")) || 3) : 1.5;
    await sleep(wait * 1000, signal);
    return getJson(url, signal, true);
  }
  if (res.ok) return res.json() as Promise<T>;
  if (res.status === 404) throw new HorizonError("not_found", "No account at this address on this network.");
  if (res.status === 429) throw new HorizonError("rate_limited", "Stellar's public API is busy. Wait a minute and try again.");
  if (res.status === 400) throw new HorizonError("bad_request", "Stellar didn't accept that address.");
  throw new HorizonError("server", `Stellar returned an error (${res.status}). Try again in a moment.`);
}

interface Page<T> {
  _embedded: { records: T[] };
  _links: { next: { href: string } };
}

/** Pages newest-first until a record falls before the wrap year or the page cap is hit. */
async function pageYear<T>(
  firstUrl: string,
  timeOf: (r: T) => string,
  cap: number,
  signal?: AbortSignal,
  onPage?: (count: number) => void,
): Promise<{ records: T[]; truncated: boolean }> {
  const yearStart = Date.UTC(WRAP_YEAR, 0, 1);
  const records: T[] = [];
  let url = firstUrl;
  for (let page = 0; page < cap; page++) {
    let data: Page<T>;
    try {
      data = await getJson<Page<T>>(url, signal);
    } catch (e) {
      // A deep page failing shouldn't throw away the months already read: wrap what we have.
      if (records.length > 0 && e instanceof HorizonError && e.kind !== "bad_request") return { records, truncated: true };
      throw e;
    }
    const batch = data._embedded.records;
    for (const r of batch) {
      if (Date.parse(timeOf(r)) < yearStart) return { records, truncated: false };
      records.push(r);
    }
    onPage?.(records.length);
    if (batch.length < PAGE) return { records, truncated: false };
    url = data._links.next.href;
  }
  return { records, truncated: true };
}

export function fetchAccount(id: string, net: Network, signal?: AbortSignal) {
  return getJson<HorizonAccount>(`${HORIZON[net]}/accounts/${id}`, signal);
}

export function fetchYearOperations(id: string, net: Network, signal?: AbortSignal, onPage?: (count: number) => void) {
  return pageYear<HorizonOp>(
    `${HORIZON[net]}/accounts/${id}/operations?order=desc&limit=${PAGE}&join=transactions`,
    (r) => r.created_at,
    OPS_PAGE_CAP,
    signal,
    onPage,
  );
}

export function fetchYearTrades(id: string, net: Network, signal?: AbortSignal) {
  return pageYear<HorizonTrade>(
    `${HORIZON[net]}/accounts/${id}/trades?order=desc&limit=${PAGE}`,
    (r) => r.ledger_close_time,
    TRADES_PAGE_CAP,
    signal,
  );
}

/** When the account first appeared: its oldest operation. */
export async function fetchCreatedAt(id: string, net: Network, signal?: AbortSignal): Promise<string | undefined> {
  const data = await getJson<Page<HorizonOp>>(`${HORIZON[net]}/accounts/${id}/operations?order=asc&limit=1`, signal);
  return data._embedded.records[0]?.created_at;
}

const priceCacheKey = () => `xlmusd:${WRAP_YEAR}:${new Date().toISOString().slice(0, 10)}`;

/** Today's cached XLM/USD series, if this browser already fetched it. */
export function cachedXlmUsd(net: Network): Record<string, number> | null {
  if (net !== "public" || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(priceCacheKey());
    return raw ? (JSON.parse(raw) as Record<string, number>) : null;
  } catch {
    return null;
  }
}

/** Daily XLM/USDC closes for the wrap year. Mainnet only; testnet prices mean nothing. Slow on Horizon (5–10s), so cached per day. */
export async function fetchXlmUsdDaily(net: Network, signal?: AbortSignal): Promise<Record<string, number>> {
  if (net !== "public") return {};
  const cached = cachedXlmUsd(net);
  if (cached) return cached;
  const day = 86_400_000;
  const end = Math.floor(Date.now() / day) * day + day;
  let url =
    `${HORIZON.public}/trade_aggregations?base_asset_type=native&counter_asset_type=credit_alphanum4` +
    `&counter_asset_code=USDC&counter_asset_issuer=${USDC_ISSUER}&resolution=${day}` +
    `&start_time=${Date.UTC(WRAP_YEAR, 0, 1)}&end_time=${end}&limit=200&order=asc`;
  const out: Record<string, number> = {};
  for (let i = 0; i < 3; i++) {
    const data = await getJson<Page<{ timestamp: string; close: string }>>(url, signal);
    for (const r of data._embedded.records) out[new Date(Number(r.timestamp)).toISOString().slice(0, 10)] = Number(r.close);
    if (data._embedded.records.length < 200) break;
    url = data._links.next.href;
  }
  try {
    localStorage.setItem(priceCacheKey(), JSON.stringify(out));
  } catch {
    // Storage full or blocked: fine, we just refetch next time.
  }
  return out;
}

/** Resolve name*domain.com through the domain's stellar.toml federation server (SEP-2). */
export async function resolveFederation(address: string, signal?: AbortSignal): Promise<string> {
  const domain = address.split("*")[1];
  const fail = () => new HorizonError("not_found", `Couldn't find ${address}. Check the spelling, or paste the G… address instead.`);
  let toml: string;
  try {
    const res = await fetch(`https://${domain}/.well-known/stellar.toml`, { signal });
    if (!res.ok) throw fail();
    toml = await res.text();
  } catch (e) {
    if (signal?.aborted) throw e;
    throw fail();
  }
  const server = toml.match(/^\s*FEDERATION_SERVER\s*=\s*"([^"]+)"/m)?.[1];
  if (!server) throw fail();
  try {
    const res = await fetch(`${server}?q=${encodeURIComponent(address)}&type=name`, { signal });
    const data = (await res.json()) as { account_id?: string };
    if (!data.account_id) throw fail();
    return data.account_id;
  } catch (e) {
    if (signal?.aborted) throw e;
    throw fail();
  }
}

/** Home domains for a handful of accounts, to put names on counterparties. Failures are ignored. */
export async function fetchHomeDomains(ids: string[], net: Network, signal?: AbortSignal): Promise<Record<string, string>> {
  const results = await Promise.allSettled(ids.filter((id) => id.startsWith("G")).map((id) => fetchAccount(id, net, signal)));
  const out: Record<string, string> = {};
  for (const r of results) if (r.status === "fulfilled" && r.value.home_domain) out[r.value.id] = r.value.home_domain;
  return out;
}
