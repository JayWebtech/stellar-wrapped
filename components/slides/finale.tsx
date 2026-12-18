"use client";

import { motion } from "motion/react";
import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { CopyButton } from "@/components/prestigeui/copy-button";
import { MembershipCard } from "@/components/prestigeui/membership-card";
import { useStory } from "@/components/story/story";
import { shortAddress } from "@/lib/stellar/address";
import { feeComparison, fmtAmount, fmtCompact, fmtInt, fmtMonthYear, fmtUsd } from "@/lib/wrap/format";
import { xShareUrl } from "@/lib/wrap/share-text";
import type { WrapStats } from "@/lib/wrap/types";
import { CountUp, EASE_OUT, Headline, Lede, Pill, SlideShell } from "./kit";
import { PERSONA_STICKER, Sticker } from "./stickers";

export function TraderSlide({ stats }: { stats: WrapStats }) {
  const s = stats.swaps;
  const cells = [
    { label: "path payments", value: s.pathPayments },
    { label: "DEX offers", value: s.offers },
    { label: "order book fills", value: s.trades },
    { label: "pool moves", value: s.lpOps },
  ].filter((c) => c.value > 0);
  return (
    <SlideShell>
      <Headline>DEX mode: on</Headline>
      <CountUp value={s.total || s.trades} className="type-number mt-6 block text-[clamp(84px,26cqw,132px)] text-[var(--accent)]" />
      <Lede delay={0.6}>{s.total ? "trades, swaps and offers you made yourself." : "times the order book filled your offers."}</Lede>
      <div className="mt-auto grid grid-cols-2 gap-3">
        {cells.map((c, i) => (
          <motion.div
            key={c.label}
            className="rounded-[20px] border-2 border-[var(--fg)]/25 p-4"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 + i * 0.1 }}
          >
            <p className="type-number text-[32px]">{fmtCompact(c.value)}</p>
            <p className="mt-1 text-[14px] font-semibold text-[var(--muted)]">{c.label}</p>
          </motion.div>
        ))}
      </div>
      {s.topPair && (
        <div className="mt-4">
          <Pill>Favorite pair: {s.topPair}</Pill>
        </div>
      )}
    <Sticker kind="rocket" size={96} className="top-[46%] right-[10%]" delay={1.2} />
      </SlideShell>
  );
}

export function SorobanSlide({ stats }: { stats: WrapStats }) {
  const s = stats.soroban;
  return (
    <SlideShell>
      <Headline>Smart contract era</Headline>
      <CountUp value={s.calls} className="type-number mt-6 block text-[clamp(84px,26cqw,132px)] text-[var(--accent)]" />
      <Lede delay={0.6}>
        contract calls across {fmtInt(s.contracts)} {s.contracts === 1 ? "contract" : "contracts"}. Soroban knows your name.
      </Lede>
      <div className="mt-auto flex flex-col gap-3">
        {s.topFunction && (
          <motion.div
            className="rounded-[22px] bg-[var(--fg)] p-5 text-[var(--bg)]"
            initial={{ opacity: 0, rotate: 3, y: 20 }}
            animate={{ opacity: 1, rotate: 1, y: 0 }}
            transition={{ delay: 0.9, type: "spring", stiffness: 160, damping: 15 }}
          >
            <p className="text-sm font-semibold opacity-70">Your favorite function</p>
            <p className="type-display mt-1 text-[clamp(26px,8cqw,36px)] normal-case">{s.topFunction.name}()</p>
            <p className="mt-1 text-[15px] font-semibold">called {fmtInt(s.topFunction.calls)} times</p>
          </motion.div>
        )}
        {s.topContract && (
          <p className="type-body text-[15px] text-[var(--muted)]">
            Most-used contract: {shortAddress(s.topContract.id, 6)}, {fmtInt(s.topContract.calls)} calls.
          </p>
        )}
      </div>
      <Sticker kind="satellite" size={108} className="top-[22%] right-[6%]" delay={0.6} tilt={0} />
    </SlideShell>
  );
}

export function FeesSlide({ stats }: { stats: WrapStats }) {
  const f = stats.fees;
  if (f.stroops === 0)
    return (
      <SlideShell>
        <Headline>All of that cost you</Headline>
        <div className="my-auto">
          <span className="type-number block text-[clamp(120px,44cqw,220px)]">0</span>
          <span className="type-display text-3xl">XLM in fees</span>
        </div>
        <Lede delay={0.8}>Someone else picked up the tab on every single transaction. Must be nice.</Lede>
        <Sticker kind="coin" size={84} className="top-[26%] right-[8%]" delay={0.7} tilt={12} />
      </SlideShell>
    );
  return (
    <SlideShell>
      <Headline>All of that cost you</Headline>
      <div className="my-auto">
        <CountUp
          value={f.xlm}
          format={(n) => (n >= 1 ? n.toFixed(2) : n.toFixed(4))}
          className="type-number block text-[clamp(76px,24cqw,124px)]"
        />
        <span className="type-display text-3xl">XLM in fees</span>
        {f.usd > 0 && <p className="mt-3 text-[20px] font-bold">That&apos;s about {fmtUsd(f.usd)}.</p>}
      </div>
      <Lede delay={1}>
        {feeComparison(f.usd, f.xlm)} Spread across {fmtInt(f.txs)} {f.txs === 1 ? "transaction" : "transactions"} you paid for.
      </Lede>
      <Sticker kind="coin" size={84} className="top-[26%] right-[8%]" delay={0.7} tilt={12} />
    </SlideShell>
  );
}

export function PersonaSlide({ stats }: { stats: WrapStats }) {
  const p = stats.persona;
  return (
    <SlideShell>
      <Lede delay={0.1} className="text-[19px]">
        Your {stats.year} Stellar personality
      </Lede>
      <div className="relative mt-6 h-[150px]" aria-hidden>
        <svg viewBox="-160 -150 320 160" className="absolute inset-0 h-full w-full">
          {Array.from({ length: 61 }, (_, i) => {
            const a = Math.PI + (i / 60) * Math.PI;
            const long = i % 5 === 0;
            return (
              <line
                key={i}
                x1={Math.cos(a) * 140}
                y1={Math.sin(a) * 140}
                x2={Math.cos(a) * (long ? 112 : 124)}
                y2={Math.sin(a) * (long ? 112 : 124)}
                stroke="var(--fg)"
                strokeOpacity={long ? 0.8 : 0.4}
                strokeWidth={long ? 2.5 : 1.5}
              />
            );
          })}
          <motion.line
            x1={0}
            y1={0}
            x2={0}
            y2={-118}
            stroke="var(--accent)"
            strokeWidth={5}
            strokeLinecap="round"
            initial={{ rotate: -90 }}
            animate={{ rotate: [-90, 70, 15] }}
            transition={{ delay: 0.4, duration: 1.8, ease: EASE_OUT }}
            style={{ originX: "0px", originY: "0px" }}
          />
          <circle r="10" fill="var(--accent)" />
        </svg>
      </div>
      <motion.h2
        className="type-display mt-6 text-[clamp(40px,13cqw,62px)]"
        initial={{ opacity: 0, scale: 1.3, filter: "blur(16px)" }}
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        transition={{ delay: 1.6, duration: 0.8, ease: EASE_OUT }}
      >
        {p.name}
      </motion.h2>
      <Lede delay={2.2} className="mt-4 text-[19px]">
        {p.line}
      </Lede>
    <Sticker kind={PERSONA_STICKER[stats.persona.id] ?? "planet"} size={124} className="right-[8%] bottom-[16%]" delay={2.6} />
      </SlideShell>
  );
}

export function QuietSlide({ stats }: { stats: WrapStats }) {
  return (
    <SlideShell>
      <Headline>A quiet {stats.year}</Headline>
      <Lede className="mt-3" delay={0.3}>
        No moves on chain this year. Your wallet is still here, holding:
      </Lede>
      <ul className="mt-auto flex flex-col gap-3">
        {stats.balances.slice(0, 5).map((b, i) => (
          <motion.li
            key={b.key}
            className="flex items-baseline justify-between border-b-2 border-[var(--fg)]/20 pb-2"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 + i * 0.1 }}
          >
            <span className="type-display text-2xl">{b.code}</span>
            <span className="type-number text-3xl">{fmtAmount(b.amount)}</span>
          </motion.li>
        ))}
      </ul>
      <p className="type-display mt-6 text-2xl">See you in {stats.year + 1}</p>
    <Sticker kind="moon" size={128} className="top-[36%] right-[10%]" delay={0.8} />
      </SlideShell>
  );
}

export function FinalSlide({ stats, handle, shareUrl }: { stats: WrapStats; handle: string; shareUrl: string }) {
  const { goTo } = useStory();
  const top = stats.topAssets[0]?.code ?? stats.balances[0]?.code ?? "XLM";
  const bestie = stats.counterparties[0];
  const tiles = [
    { label: "moves", value: fmtCompact(stats.totalOps) + (stats.truncated ? "+" : "") },
    { label: "active days", value: fmtInt(stats.activeDays) },
    { label: "top asset", value: top },
    { label: "bestie", value: bestie ? (bestie.homeDomain ?? shortAddress(bestie.address, 3)) : "solo" },
  ];
  return (
    <SlideShell className="items-center pt-20">
      <motion.div
        className="w-full max-w-[360px]"
        initial={{ y: 40, opacity: 0, rotate: -3 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 140, damping: 16 }}
        data-no-tap
      >
        <MembershipCard
          name={handle}
          number={fmtInt(stats.totalOps)}
          tier={stats.persona.name}
          since={stats.createdAt ? fmtMonthYear(stats.createdAt) : String(stats.year)}
          brand={<span className="font-semibold tracking-tight">Stellar Wrapped {String(stats.year).slice(2)}</span>}
          className="w-full"
        />
      </motion.div>
      <div className="mt-5 grid w-full max-w-[360px] grid-cols-2 gap-2.5">
        {tiles.map((t, i) => (
          <motion.div
            key={t.label}
            className="rounded-[18px] bg-[color-mix(in_srgb,var(--fg)_10%,transparent)] px-4 py-3"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 + i * 0.08 }}
          >
            <p className="truncate text-[22px] font-extrabold tracking-tight text-[var(--accent)] [font-variation-settings:'wdth'_105]">{t.value}</p>
            <p className="text-[13px] font-semibold text-[var(--muted)]">{t.label}</p>
          </motion.div>
        ))}
      </div>
      <div className="mt-auto flex w-full max-w-[360px] flex-col gap-2.5" data-share-ignore>
        <a
          href={xShareUrl(stats)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-12 items-center justify-center gap-2.5 rounded-full bg-[var(--fg)] text-[16px] font-bold text-[var(--bg)] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fg)]"
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-[17px] fill-current">
            <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
          </svg>
          Share on X
        </a>
        <div className="flex items-center justify-center gap-2">
          <CopyButton
            textToCopy={shareUrl}
            text="Copy link"
            className="h-10 rounded-full border-2 border-[var(--fg)]/40 bg-transparent px-4 text-[14px] font-semibold text-[var(--fg)]"
          />
          <button
            type="button"
            onClick={() => goTo(1)}
            className="flex h-10 items-center gap-1.5 rounded-full border-2 border-[var(--fg)]/40 px-4 text-[14px] font-semibold transition-transform active:scale-95"
          >
            <RotateCcw className="size-4" /> Replay
          </button>
          <Link href="/" className="flex h-10 items-center rounded-full border-2 border-[var(--fg)]/40 px-4 text-[14px] font-semibold transition-transform active:scale-95">
            New wallet
          </Link>
        </div>
      </div>
    </SlideShell>
  );
}
