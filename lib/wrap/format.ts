const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const monthName = (m: number) => MONTHS[m];

export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export function fmtCompact(n: number): string {
  return n >= 10_000 ? Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n) : fmtInt(n);
}

export function fmtAmount(n: number): string {
  if (n === 0) return "0";
  if (n >= 1_000_000) return fmtCompact(n);
  if (n >= 100) return fmtInt(n);
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return n.toLocaleString("en-US", { maximumSignificantDigits: 3 });
}

export function fmtUsd(n: number): string {
  if (n >= 1_000_000) return `$${fmtCompact(n)}`;
  if (n >= 1) return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n >= 100 ? 0 : 2 });
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumSignificantDigits: 2 });
}

/** "2026-03-14" -> "March 14" */
export function fmtDay(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

export function fmtMonthYear(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

export function hourLabel(h: number): string {
  const suffix = h < 12 ? "am" : "pm";
  return `${h % 12 === 0 ? 12 : h % 12}${suffix}`;
}

export function clockPersona(h: number): { name: string; line: string } {
  if (h <= 4) return { name: "Night Owl", line: "Most of your moves happened while the rest of us slept." };
  if (h <= 9) return { name: "Early Bird", line: "Coffee, then ledger. Or maybe ledger, then coffee." };
  if (h <= 16) return { name: "Day Shift", line: "You treat Stellar like a job. A good one." };
  return { name: "Evening Operator", line: "After hours is when you get things done." };
}

/** A playful real-world comparison for a tiny fee total. */
export function feeComparison(usd: number, xlm: number): string {
  if (usd <= 0) return `${fmtAmount(xlm)} XLM. Basically a rounding error.`;
  if (usd < 0.05) return "Less than a single gumball from a machine.";
  if (usd < 1) return "Less than a pack of gum. For a whole year.";
  if (usd < 5) return "About one fancy coffee, for every move you made all year.";
  if (usd < 50) return "A nice dinner. Not bad for a whole year on chain.";
  return "You kept validators well fed this year.";
}

export function opLabel(type: string): string {
  const map: Record<string, string> = {
    payment: "a payment",
    create_account: "creating an account",
    path_payment_strict_send: "a swap",
    path_payment_strict_receive: "a swap",
    manage_sell_offer: "an offer on the DEX",
    manage_buy_offer: "an offer on the DEX",
    create_passive_sell_offer: "an offer on the DEX",
    change_trust: "adding a trustline",
    invoke_host_function: "a smart contract call",
    set_options: "tweaking account settings",
    manage_data: "writing account data",
    account_merge: "merging an account",
    claim_claimable_balance: "claiming a balance",
    create_claimable_balance: "sending a claimable balance",
    liquidity_pool_deposit: "a pool deposit",
    liquidity_pool_withdraw: "a pool withdrawal",
  };
  return map[type] ?? type.replaceAll("_", " ");
}
