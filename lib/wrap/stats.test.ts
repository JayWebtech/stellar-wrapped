import { describe, expect, it } from "vitest";
import { computeStats, USDC_ISSUER } from "./stats";
import { mantra } from "./persona";
import type { HorizonOp, HorizonTrade } from "./types";

const ME = "GME";
const BOB = "GBOB";
const SPONSOR = "GSPONSOR";
let seq = 0;

function op(partial: Partial<HorizonOp> & { created_at: string }): HorizonOp {
  seq++;
  return {
    id: String(seq),
    type: "payment",
    transaction_hash: `tx${seq}`,
    source_account: ME,
    transaction: { fee_charged: "100", source_account: ME },
    ...partial,
  };
}

const usdc = { asset_type: "credit_alphanum4", asset_code: "USDC", asset_issuer: USDC_ISSUER };
const xlmUsd = { "2026-03-01": 0.5, "2026-03-02": 0.5, "2026-04-01": 1 };

describe("computeStats", () => {
  it("marks an empty year as quiet", () => {
    const s = computeStats({ account: ME, ops: [], trades: [], xlmUsd: {} });
    expect(s.quiet).toBe(true);
    expect(s.persona.id).toBe("dormant");
    expect(s.busiestDay).toBeUndefined();
    expect(s.daily).toHaveLength(365);
  });

  it("ignores operations outside the wrap year", () => {
    const s = computeStats({ account: ME, ops: [op({ created_at: "2025-12-31T23:00:00Z" })], trades: [], xlmUsd });
    expect(s.quiet).toBe(true);
  });

  it("counts ops, txs, days, months, hours and a streak across a month boundary", () => {
    const ops = [
      op({ created_at: "2026-01-30T10:00:00Z", from: ME, to: BOB, asset_type: "native", amount: "10" }),
      op({ created_at: "2026-01-31T10:00:00Z", from: ME, to: BOB, asset_type: "native", amount: "10" }),
      op({ created_at: "2026-02-01T10:00:00Z", from: BOB, to: ME, asset_type: "native", amount: "5" }),
      op({ created_at: "2026-02-01T11:00:00Z", from: BOB, to: ME, asset_type: "native", amount: "5" }),
      op({ created_at: "2026-05-01T02:00:00Z", from: BOB, to: ME, asset_type: "native", amount: "1" }),
    ];
    const s = computeStats({ account: ME, ops, trades: [], xlmUsd });
    expect(s.totalOps).toBe(5);
    expect(s.totalTxs).toBe(5);
    expect(s.activeDays).toBe(4);
    expect(s.longestStreak).toEqual({ days: 3, start: "2026-01-30", end: "2026-02-01" });
    expect(s.busiestDay).toEqual({ date: "2026-02-01", count: 2 });
    expect(s.monthly[0]).toBe(2);
    expect(s.hourly[10]).toBe(3);
    expect(s.counterparties[0]).toMatchObject({ address: BOB, count: 5 });
    expect(s.sent[0]).toMatchObject({ code: "XLM", amount: 20 });
    expect(s.received[0]).toMatchObject({ code: "XLM", amount: 11 });
  });

  it("counts a fee once per tx and only when this account paid it", () => {
    const shared = { transaction_hash: "txA", transaction: { fee_charged: "300", source_account: ME } };
    const ops = [
      op({ created_at: "2026-03-01T00:00:00Z", ...shared }),
      op({ created_at: "2026-03-01T00:00:00Z", ...shared }),
      op({ created_at: "2026-03-02T00:00:00Z", transaction: { fee_charged: "999", source_account: SPONSOR } }),
      op({ created_at: "2026-03-02T00:00:00Z", transaction: { fee_charged: "500", source_account: SPONSOR, fee_account: ME } }),
    ];
    const s = computeStats({ account: ME, ops, trades: [], xlmUsd });
    expect(s.fees.stroops).toBe(800);
    expect(s.fees.txs).toBe(2);
    expect(s.fees.usd).toBeCloseTo(0.00004);
  });

  it("treats a path payment to self as a swap, not a counterparty", () => {
    const ops = [
      op({
        created_at: "2026-03-01T00:00:00Z",
        type: "path_payment_strict_send",
        from: ME,
        to: ME,
        ...usdc,
        amount: "10",
        source_asset_type: "native",
        source_amount: "20",
      }),
    ];
    const trades: HorizonTrade[] = [
      { id: "t1", ledger_close_time: "2026-03-01T00:00:00Z", base_amount: "20", counter_amount: "10", base_asset_type: "native", ...{ counter_asset_type: "credit_alphanum4", counter_asset_code: "USDC", counter_asset_issuer: USDC_ISSUER } },
    ];
    const s = computeStats({ account: ME, ops, trades, xlmUsd });
    expect(s.swaps).toMatchObject({ pathPayments: 1, selfSwaps: 1, trades: 1, topPair: "XLM/USDC", total: 1 });
    expect(s.counterparties).toHaveLength(0);
    expect(s.sent).toHaveLength(0);
    expect(s.topAssets.map((a) => a.code).sort()).toEqual(["USDC", "XLM"]);
  });

  it("values XLM by that day's price, USDC at $1, and picks the biggest move by USD", () => {
    const ops = [
      op({ created_at: "2026-03-01T00:00:00Z", from: ME, to: BOB, asset_type: "native", amount: "100" }), // $50
      op({ created_at: "2026-04-01T00:00:00Z", from: ME, to: BOB, asset_type: "native", amount: "60" }), // $60
      op({ created_at: "2026-04-02T00:00:00Z", from: BOB, to: ME, ...usdc, amount: "55" }), // $55, price falls back to Apr 1
    ];
    const s = computeStats({ account: ME, ops, trades: [], xlmUsd });
    expect(s.sentUsd).toBeCloseTo(110);
    expect(s.receivedUsd).toBeCloseTo(55);
    expect(s.biggestMove).toMatchObject({ amount: 60, code: "XLM", direction: "out" });
  });

  it("reads soroban contract and function names from invoke parameters", () => {
    const params = [
      { type: "Address", value: "AAAAEgAAAAGt785ZruUpaPdgYdSUwlJbdWWfpClqZfSZ7ynlZHfklg==" },
      { type: "Sym", value: "AAAADwAAAAh0cmFuc2Zlcg==" },
    ];
    const ops = [1, 2, 3, 4, 5].map((i) =>
      op({ created_at: `2026-06-0${i}T12:00:00Z`, type: "invoke_host_function", function: "HostFunctionTypeHostFunctionTypeInvokeContract", parameters: params }),
    );
    const s = computeStats({ account: ME, ops, trades: [], xlmUsd });
    expect(s.soroban.calls).toBe(5);
    expect(s.soroban.contracts).toBe(1);
    expect(s.soroban.topFunction).toEqual({ name: "transfer", calls: 5 });
    expect(s.persona.id).toBe("soroban");
  });

  it("builds a four-line mantra", () => {
    const ops = [op({ created_at: "2026-03-01T00:00:00Z", from: ME, to: BOB, ...usdc, amount: "1" })];
    const s = computeStats({
      account: ME,
      ops,
      trades: [],
      xlmUsd,
      accountInfo: { id: ME, subentry_count: 1, balances: [{ asset_type: "native", balance: "12" }] },
    });
    expect(mantra(s)).toEqual(["send usdc", "hold xlm", "move slowly", "confuse whales"]);
  });
});
