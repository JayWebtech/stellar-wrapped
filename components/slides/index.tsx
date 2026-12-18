import type { SlideDef } from "@/components/story/story";
import type { WrapStats } from "@/lib/wrap/types";
import { ClockSlide, DaysSlide, MonthsSlide, MovesSlide, YearGridSlide } from "./activity";
import { FeesSlide, FinalSlide, PersonaSlide, QuietSlide, SorobanSlide, TraderSlide } from "./finale";
import { AssetsSlide, BestieSlide, BiggestSlide, MantraSlide, MoneySlide } from "./money";
import { GiftSlide, IntroSlide } from "./opening";

export function buildSlides(stats: WrapStats, opts: { handle: string; shareUrl: string; resolvedFrom?: string }): SlideDef[] {
  const s: SlideDef[] = [
    { id: "gift", label: "Unwrap your year", palette: "sun", duration: null, render: () => <GiftSlide year={stats.year} /> },
    { id: "intro", label: "Your year on Stellar", palette: "klein", duration: 7000, render: () => <IntroSlide stats={stats} resolvedFrom={opts.resolvedFrom} /> },
  ];
  const add = (cond: unknown, def: SlideDef) => cond && s.push(def);

  if (stats.quiet) {
    add(true, { id: "quiet", label: "A quiet year", palette: "bone", duration: 9000, render: () => <QuietSlide stats={stats} /> });
  } else {
    add(true, { id: "moves", label: "Total moves", palette: "night", duration: 7000, render: () => <MovesSlide stats={stats} /> });
    // A capped read only covers the newest stretch, so day/month/hour patterns would mislead.
    const fullYear = !stats.truncated;
    add(fullYear, { id: "days", label: "Active days", palette: "sun", duration: 7000, render: () => <DaysSlide stats={stats} /> });
    add(fullYear, { id: "grid", label: "Day by day", palette: "night", duration: 8000, render: () => <YearGridSlide stats={stats} /> });
    add(fullYear && stats.busiestMonth, { id: "months", label: "Busiest month", palette: "gum", duration: 7000, render: () => <MonthsSlide stats={stats} /> });
    add(fullYear && stats.peakHour, { id: "clock", label: "Peak hour", palette: "oxblood", duration: 8000, render: () => <ClockSlide stats={stats} /> });
    add(stats.topAssets.length, { id: "assets", label: "Top assets", palette: "night", duration: 10000, render: () => <AssetsSlide stats={stats} /> });
    add(true, { id: "mantra", label: "Your mantra", palette: "klein", duration: 8000, render: () => <MantraSlide stats={stats} /> });
    add(stats.sent.length || stats.received.length, { id: "money", label: "Money moves", palette: "bone", duration: 8000, render: () => <MoneySlide stats={stats} /> });
    add(stats.counterparties.length, { id: "bestie", label: "On-chain bestie", palette: "sun", duration: 8000, render: () => <BestieSlide stats={stats} /> });
    add(stats.biggestMove, { id: "biggest", label: "Biggest move", palette: "gum", duration: 9000, render: () => <BiggestSlide stats={stats} /> });
    add(stats.swaps.total || stats.swaps.trades, { id: "dex", label: "DEX activity", palette: "night", duration: 7000, render: () => <TraderSlide stats={stats} /> });
    add(stats.soroban.calls, { id: "soroban", label: "Smart contracts", palette: "klein", duration: 8000, render: () => <SorobanSlide stats={stats} /> });
    add(stats.totalTxs, { id: "fees", label: "Fees", palette: "sun", duration: 7000, render: () => <FeesSlide stats={stats} /> });
  }

  s.push(
    { id: "persona", label: "Your personality", palette: "oxblood", duration: 8000, render: () => <PersonaSlide stats={stats} /> },
    { id: "final", label: "Your Stellar pass", palette: "night", duration: null, render: () => <FinalSlide stats={stats} handle={opts.handle} shareUrl={opts.shareUrl} /> },
  );
  return s;
}
