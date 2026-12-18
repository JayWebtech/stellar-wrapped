export type Network = "public" | "testnet";

export interface HorizonTx {
  fee_charged: string;
  fee_account?: string;
  source_account: string;
  memo_type?: string;
  memo?: string;
  operation_count?: number;
}

export interface BalanceChange {
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
  type: string;
  from?: string;
  to?: string;
  amount: string;
}

/** Only the Horizon operation fields the stats engine reads. */
export interface HorizonOp {
  id: string;
  type: string;
  created_at: string;
  transaction_hash: string;
  source_account: string;
  transaction?: HorizonTx;
  from?: string;
  to?: string;
  amount?: string;
  asset_type?: string;
  asset_code?: string;
  asset_issuer?: string;
  source_amount?: string;
  source_asset_type?: string;
  source_asset_code?: string;
  source_asset_issuer?: string;
  funder?: string;
  account?: string;
  starting_balance?: string;
  into?: string;
  trustor?: string;
  limit?: string;
  function?: string;
  parameters?: { type: string; value: string }[];
  asset_balance_changes?: BalanceChange[] | null;
  selling_asset_type?: string;
  selling_asset_code?: string;
  selling_asset_issuer?: string;
  buying_asset_type?: string;
  buying_asset_code?: string;
  buying_asset_issuer?: string;
}

export interface HorizonTrade {
  id: string;
  ledger_close_time: string;
  trade_type?: string;
  base_account?: string;
  counter_account?: string;
  base_amount: string;
  counter_amount: string;
  base_asset_type: string;
  base_asset_code?: string;
  base_asset_issuer?: string;
  counter_asset_type: string;
  counter_asset_code?: string;
  counter_asset_issuer?: string;
}

export interface HorizonBalance {
  balance: string;
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
}

export interface HorizonAccount {
  id: string;
  home_domain?: string;
  balances: HorizonBalance[];
  subentry_count: number;
}

/** Asset identity: "XLM" for native, otherwise "CODE:ISSUER". */
export type AssetKey = string;

export interface AssetAmount {
  key: AssetKey;
  code: string;
  amount: number;
  usd: number;
}

export interface Movement {
  at: string;
  asset: AssetKey;
  code: string;
  amount: number;
  usd: number;
  direction: "in" | "out";
  counterparty?: string;
  kind: string;
}

export interface Persona {
  id: string;
  name: string;
  line: string;
}

export interface WrapStats {
  account: string;
  year: number;
  quiet: boolean;
  truncated: boolean;
  createdAt?: string;
  homeDomain?: string;
  balances: AssetAmount[];
  totalOps: number;
  totalTxs: number;
  activeDays: number;
  longestStreak: { days: number; start?: string; end?: string };
  daily: number[];
  monthly: number[];
  hourly: number[];
  busiestDay?: { date: string; count: number };
  busiestMonth?: { month: number; count: number };
  peakHour?: { hour: number; count: number };
  sent: AssetAmount[];
  received: AssetAmount[];
  sentUsd: number;
  receivedUsd: number;
  usdMoved: number;
  topAssets: { key: AssetKey; code: string; issuer?: string; ops: number; volume: number }[];
  distinctAssets: number;
  counterparties: { address: string; count: number; sentUsd: number; receivedUsd: number; homeDomain?: string }[];
  distinctCounterparties: number;
  biggestMove?: Movement;
  swaps: { pathPayments: number; selfSwaps: number; trades: number; offers: number; lpOps: number; topPair?: string; total: number };
  fees: { stroops: number; xlm: number; usd: number; txs: number };
  soroban: { calls: number; contracts: number; topContract?: { id: string; calls: number }; topFunction?: { name: string; calls: number } };
  trustlines: { added: number; removed: number };
  firstOp?: { at: string; type: string };
  lastOp?: { at: string; type: string };
  opTypeCounts: Record<string, number>;
  persona: Persona;
}
