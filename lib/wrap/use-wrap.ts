"use client";

import { useEffect, useState } from "react";
import { parseAddress } from "@/lib/stellar/address";
import {
  cachedXlmUsd,
  fetchAccount,
  fetchCreatedAt,
  fetchHomeDomains,
  fetchXlmUsdDaily,
  fetchYearOperations,
  fetchYearTrades,
  HorizonError,
  resolveFederation,
} from "@/lib/stellar/horizon";
import { computeStats } from "./stats";
import type { Network, WrapStats } from "./types";

export type WrapErrorKind = "invalid" | "contract" | "muxed" | "not_found" | "rate_limited" | "network" | "server";

export type WrapState =
  | { status: "loading"; phase: number; opsRead: number }
  | { status: "ready"; stats: WrapStats; resolvedFrom?: string }
  | { status: "error"; kind: WrapErrorKind; message: string };

export const LOAD_PHASES = ["Finding your account", "Reading your ledgers", "Checking the DEX", "Counting your lumens", "Wrapping it up"];

export function useWrap(input: string, network: Network, attempt = 0): WrapState {
  const [state, setState] = useState<WrapState>({ status: "loading", phase: 0, opsRead: 0 });

  useEffect(() => {
    const ctrl = new AbortController();
    const { signal } = ctrl;
    const set = (s: WrapState) => !signal.aborted && setState(s);

    (async () => {
      set({ status: "loading", phase: 0, opsRead: 0 });
      const parsed = parseAddress(input);
      if (parsed.kind === "contract")
        return set({ status: "error", kind: "contract", message: "That's a contract address. Wraps work for wallet addresses (they start with G) for now." });
      if (parsed.kind === "muxed")
        return set({ status: "error", kind: "muxed", message: "That's a muxed address. Paste the base wallet address that starts with G." });
      if (parsed.kind === "invalid")
        return set({ status: "error", kind: "invalid", message: "That doesn't look like a Stellar address. Wallet addresses start with G and are 56 characters long." });

      const id = parsed.kind === "federated" ? await resolveFederation(parsed.value, signal) : parsed.value;
      const account = await fetchAccount(id, network, signal);

      let opsRead = 0;
      set({ status: "loading", phase: 1, opsRead });
      // Prices are slow on Horizon; don't make people wait for them.
      const pricesP = fetchXlmUsdDaily(network, signal).catch(() => ({}) as Record<string, number>);
      const [opsRes, tradesRes, createdAt] = await Promise.all([
        fetchYearOperations(id, network, signal, (n) => {
          opsRead = n;
          set({ status: "loading", phase: 1, opsRead: n });
        }),
        fetchYearTrades(id, network, signal).catch(() => ({ records: [], truncated: false })),
        fetchCreatedAt(id, network, signal).catch(() => undefined),
      ]);

      set({ status: "loading", phase: 3, opsRead });
      const base = {
        account: id,
        ops: opsRes.records,
        trades: tradesRes.records,
        truncated: opsRes.truncated,
        createdAt,
        accountInfo: account,
      };
      const cached = cachedXlmUsd(network);
      const stats = computeStats({ ...base, xlmUsd: cached ?? {} });

      set({ status: "loading", phase: 4, opsRead });
      const domains = await fetchHomeDomains(
        stats.counterparties.map((c) => c.address),
        network,
        signal,
      ).catch(() => ({}) as Record<string, string>);
      const named = (s: WrapStats): WrapStats => ({ ...s, counterparties: s.counterparties.map((c) => ({ ...c, homeDomain: domains[c.address] })) });
      const resolvedFrom = parsed.kind === "federated" ? parsed.value : undefined;
      set({ status: "ready", stats: named(stats), resolvedFrom });

      if (!cached) {
        const xlmUsd = await pricesP;
        if (Object.keys(xlmUsd).length) set({ status: "ready", stats: named(computeStats({ ...base, xlmUsd })), resolvedFrom });
      }
    })().catch((e: unknown) => {
      if (signal.aborted) return;
      if (e instanceof HorizonError) {
        const kind: WrapErrorKind = e.kind === "bad_request" ? "invalid" : e.kind;
        return set({ status: "error", kind, message: e.message });
      }
      set({ status: "error", kind: "server", message: "Something went wrong while reading this account. Try again." });
    });

    return () => ctrl.abort();
  }, [input, network, attempt]);

  return state;
}
