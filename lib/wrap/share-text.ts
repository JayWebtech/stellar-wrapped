import { SITE_URL } from "@/lib/site";
import { fmtInt } from "./format";
import type { WrapStats } from "./types";

const count = (n: number, one: string, many: string, more = false) => `${fmtInt(n)}${more ? "+" : ""} ${n === 1 && !more ? one : many}`;

/** The post a wallet's owner gets prefilled when they share their wrap on X. */
export function xShareText(s: Pick<WrapStats, "year" | "quiet" | "totalOps" | "truncated" | "activeDays" | "persona">): string {
  const head = s.quiet
    ? `My ${s.year} on Stellar was a quiet one 😴`
    : `My ${s.year} on Stellar, unwrapped ✨\n${count(s.totalOps, "move", "moves", s.truncated)} across ${count(s.activeDays, "day", "days")}.`;
  return `${head}\nStellar personality: ${s.persona.name}.\n\nGet yours 👇 #StellarWrapped`;
}

/** X's compose screen with the text and the site link filled in. */
export function xShareUrl(stats: Parameters<typeof xShareText>[0]): string {
  const q = new URLSearchParams({ text: xShareText(stats), url: SITE_URL });
  return `https://x.com/intent/post?${q}`;
}
