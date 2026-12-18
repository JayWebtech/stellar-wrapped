import type { Persona, WrapStats } from "./types";

type Base = Omit<WrapStats, "persona">;

const PERSONAS: { test: (s: Base) => boolean; persona: Persona }[] = [
  {
    test: (s) => s.soroban.calls >= 5 && s.soroban.calls / s.totalOps >= 0.2,
    persona: { id: "soroban", name: "Soroban Explorer", line: "You went where the smart contracts live and kept going." },
  },
  {
    test: (s) => s.swaps.total >= 10 && s.swaps.total / s.totalOps >= 0.3,
    persona: { id: "dex", name: "DEX Wizard", line: "Order books, paths, pools. You speak fluent liquidity." },
  },
  {
    test: (s) => s.totalOps >= 10 && s.peakHour !== undefined && s.peakHour.hour <= 4,
    persona: { id: "owl", name: "Night Owl", line: "The ledger never sleeps. Apparently neither do you." },
  },
  {
    test: (s) => (s.biggestMove?.usd ?? 0) >= 10_000,
    persona: { id: "mover", name: "Big Mover", line: "When you move, the network notices." },
  },
  {
    test: (s) => s.distinctAssets >= 8,
    persona: { id: "collector", name: "The Collector", line: "Why hold one asset when you can hold all of them?" },
  },
  {
    test: (s) => s.distinctCounterparties >= 20,
    persona: { id: "social", name: "Social Butterfly", line: "Half the network has your address saved." },
  },
  {
    test: (s) => s.longestStreak.days >= 7,
    persona: { id: "steady", name: "Steady Stacker", line: "Day after day, ledger after ledger. Consistency is your alpha." },
  },
  {
    test: (s) => s.totalOps >= 50,
    persona: { id: "regular", name: "Ledger Regular", line: "You don't visit Stellar. You live here." },
  },
];

const FALLBACK: Persona = { id: "lurker", name: "Lumen Lurker", line: "Few moves, all deliberate. Quiet confidence." };

export function pickPersona(s: Base): Persona {
  if (s.quiet) return { id: "dormant", name: "Sleeping Star", line: "A quiet year. Your lumens were resting up for 2027." };
  return PERSONAS.find((p) => p.test(s))?.persona ?? FALLBACK;
}

/** Four two-word lines in the spirit of "dress well / stay weird / make art / confuse people". */
export function mantra(s: WrapStats): string[] {
  const sendCode = s.sent[0]?.code;
  const held = s.balances.filter((b) => b.amount > 0);
  const holdCode = (held.find((b) => b.code !== sendCode) ?? held[0])?.code;
  const third =
    s.swaps.total > 0 ? "swap often" : s.soroban.calls > 0 ? "call contracts" : s.trustlines.added > 0 ? "trust widely" : "move slowly";
  const closer: Record<string, string> = {
    owl: "sleep never",
    collector: "collect everything",
    soroban: "ship weird code",
    dex: "outrun bots",
    mover: "move markets",
    social: "know everyone",
    steady: "show up daily",
  };
  return [
    sendCode ? `send ${sendCode.toLowerCase()}` : "send nothing",
    holdCode ? `hold ${holdCode.toLowerCase()}` : "hold steady",
    third,
    closer[s.persona.id] ?? "confuse whales",
  ];
}
