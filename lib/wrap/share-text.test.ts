import { describe, expect, it } from "vitest";
import { xShareText, xShareUrl } from "./share-text";

const base = { year: 2026, quiet: false, totalOps: 64, truncated: false, activeDays: 31, persona: { id: "regular", name: "Ledger Regular", line: "" } };

describe("xShareText", () => {
  it("sums up an active year", () => {
    expect(xShareText(base)).toBe(
      "My 2026 on Stellar, unwrapped ✨\n64 moves across 31 days.\nStellar personality: Ledger Regular.\n\nGet yours 👇 #StellarWrapped",
    );
  });
  it("uses singulars and marks capped counts", () => {
    expect(xShareText({ ...base, totalOps: 1, activeDays: 1 })).toContain("1 move across 1 day.");
    expect(xShareText({ ...base, totalOps: 10000, truncated: true })).toContain("10,000+ moves across");
  });
  it("handles a quiet year", () => {
    expect(xShareText({ ...base, quiet: true, persona: { id: "dormant", name: "Sleeping Star", line: "" } })).toMatch(/^My 2026 on Stellar was a quiet one/);
  });
  it("links the site", () => {
    const u = new URL(xShareUrl(base));
    expect(u.origin + u.pathname).toBe("https://x.com/intent/post");
    expect(u.searchParams.get("url")).toBe("https://stellar-wrapped.vercel.app");
  });
});
