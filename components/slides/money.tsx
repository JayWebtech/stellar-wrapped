"use client";

import { motion } from "motion/react";
import { InstantPhoto } from "@/components/prestigeui/instant-photo";
import { CoverFlow } from "@/components/ui/CoverFlow";
import { shortAddress } from "@/lib/stellar/address";
import { assetArt, momentArt } from "@/lib/wrap/art";
import { fmtAmount, fmtDay, fmtInt, fmtUsd } from "@/lib/wrap/format";
import { mantra } from "@/lib/wrap/persona";
import type { AssetAmount, WrapStats } from "@/lib/wrap/types";
import { EASE_OUT, Headline, Lede, SlideShell, Sparkle } from "./kit";
import { Sticker } from "./stickers";

export function AssetsSlide({ stats }: { stats: WrapStats }) {
  const top = stats.topAssets[0];
  const items = stats.topAssets.map((a, i) => ({
    id: a.key,
    image: assetArt(a.code, a.key),
    title: `${i + 1}. ${a.code}`,
    subtitle: `${fmtInt(a.ops)} moves`,
  }));
  return (
    <SlideShell className="px-0">
      <div className="px-6">
        <Headline>Your top assets</Headline>
        <Lede className="mt-3" delay={0.4}>
          You touched {fmtInt(stats.distinctAssets)} {stats.distinctAssets === 1 ? "asset" : "assets"} this year. {top.code} was in {fmtInt(top.ops)} of your moves. Drag to flip through.
        </Lede>
      </div>
      <motion.div
        className="relative my-auto h-[60%]"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.8, ease: EASE_OUT }}
      >
        <CoverFlow className="pb-24" items={items} itemWidth={180} itemHeight={180} centerGap={150} stackSpacing={52} rotation={55} enableReflection enableScroll={false} />
      </motion.div>
    </SlideShell>
  );
}

/** "dress well / stay weird / make art / confuse people", written from the account's own moves. */
export function MantraSlide({ stats }: { stats: WrapStats }) {
  const lines = mantra(stats);
  const tiles = stats.topAssets.slice(0, 4);
  return (
    <SlideShell className="justify-center px-0">
      <div className="flex flex-col gap-1" aria-label={lines.join(", ")}>
        {lines.map((line, i) => {
          const [verb, ...rest] = line.split(" ");
          const tile = tiles[i];
          const fromLeft = i % 2 === 0;
          return (
            <motion.div
              key={line}
              aria-hidden
              className="type-huge flex items-center gap-[0.14em] px-4 whitespace-nowrap"
              // Fit each line to the frame: ~0.5em per glyph at this tracking, plus the tile.
              style={{ justifyContent: fromLeft ? "flex-start" : "flex-end", fontSize: `min(86px, ${(88 / (line.length * 0.5 + (tile ? 1.1 : 0))).toFixed(2)}cqw)` }}
              initial={{ x: fromLeft ? -260 : 260, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.15 + i * 0.22, type: "spring", stiffness: 120, damping: 18 }}
            >
              {i % 2 === 1 && tile && <Tile src={assetArt(tile.code, tile.key)} delay={0.5 + i * 0.22} />}
              <span>{verb}</span>
              {i % 2 === 0 && tile && <Tile src={assetArt(tile.code, tile.key)} delay={0.5 + i * 0.22} />}
              <span>{rest.join(" ")}</span>
            </motion.div>
          );
        })}
      </div>
      <Lede className="mt-8 px-6" delay={1.4}>
        Your {stats.year} mantra, written by your own transactions.
      </Lede>
    </SlideShell>
  );
}

function Tile({ src, delay }: { src: string; delay: number }) {
  return (
    <motion.img
      src={src}
      alt=""
      className="h-[0.78em] w-[0.78em] shrink-0 rounded-[6px] object-cover"
      initial={{ scale: 0, rotate: -12 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ delay, type: "spring", stiffness: 260, damping: 15 }}
    />
  );
}

function FlowRow({ label, rows, total, max, delay }: { label: string; rows: AssetAmount[]; total: number; max: number; delay: number }) {
  const hasUsd = total > 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="type-display text-xl">{label}</span>
        <span className="type-number text-[clamp(40px,12cqw,56px)]">{hasUsd ? fmtUsd(total) : rows[0] ? `${fmtAmount(rows[0].amount)} ${rows[0].code}` : "0"}</span>
      </div>
      <motion.div
        className="mt-2 h-4 origin-left rounded-full bg-[var(--fg)]"
        style={{ width: `${Math.max(4, (total / Math.max(max, 1)) * 100)}%` }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay, duration: 1, ease: EASE_OUT }}
      />
      <p className="type-body mt-2 text-[15px] text-[var(--muted)]">
        {rows.length
          ? rows
              .slice(0, 3)
              .map((r) => `${fmtAmount(r.amount)} ${r.code}`)
              .join(", ")
          : "Nothing this year"}
      </p>
    </div>
  );
}

export function MoneySlide({ stats }: { stats: WrapStats }) {
  const usd = stats.usdMoved > 0;
  const max = Math.max(stats.sentUsd, stats.receivedUsd);
  return (
    <SlideShell>
      <Headline>Money moves</Headline>
      <Lede className="mt-3" delay={0.3}>
        {usd ? `About ${fmtUsd(stats.usdMoved)} flowed through this wallet in ${stats.year}.` : "Here's what flowed in and out of this wallet."}
      </Lede>
      <div className="mt-auto flex flex-col gap-8">
        <FlowRow label="Sent" rows={stats.sent} total={usd ? stats.sentUsd : 0} max={usd ? max : 1} delay={0.5} />
        <FlowRow label="Received" rows={stats.received} total={usd ? stats.receivedUsd : 0} max={usd ? max : 1} delay={0.8} />
      </div>
      {usd && (
        <p className="type-body mt-5 text-[12px] text-[var(--muted)]">Dollar values count XLM at each day&apos;s price and USDC at $1. Other assets aren&apos;t priced.</p>
      )}
    <Sticker kind="coin" size={88} className="top-[10%] right-[7%]" delay={0.5} tilt={10} />
      </SlideShell>
  );
}

export function BestieSlide({ stats }: { stats: WrapStats }) {
  const [first, ...rest] = stats.counterparties;
  const name = (c: (typeof stats.counterparties)[number]) => c.homeDomain ?? shortAddress(c.address, 5);
  return (
    <SlideShell>
      <Headline>Your on-chain bestie</Headline>
      <motion.div
        className="mt-6 rounded-[28px] bg-[var(--fg)] p-6 text-[var(--bg)]"
        initial={{ rotate: -6, scale: 0.8, opacity: 0 }}
        animate={{ rotate: -2, scale: 1, opacity: 1 }}
        transition={{ delay: 0.4, type: "spring", stiffness: 170, damping: 14 }}
      >
        <span className="text-sm font-semibold opacity-70">Number one</span>
        <p className={first.homeDomain ? "type-display mt-1 text-[clamp(24px,8cqw,36px)] break-words" : "type-number mt-1 text-[clamp(30px,11cqw,48px)]"}>
          {first.homeDomain ?? shortAddress(first.address, 4)}
        </p>
        <p className="mt-2 text-[15px] font-semibold">{fmtInt(first.count)} moves together</p>
      </motion.div>
      {rest.length > 0 && (
        <ol className="mt-auto flex flex-col gap-2.5">
          {rest.map((c, i) => (
            <motion.li
              key={c.address}
              className="flex items-baseline gap-4 border-b-2 border-[var(--fg)]/20 pb-2"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.9 + i * 0.12 }}
            >
              <span className="type-number w-7 text-2xl">{i + 2}</span>
              <span className="flex-1 truncate text-[17px] font-semibold">{name(c)}</span>
              <span className="text-[15px] font-semibold tabular-nums opacity-70">{fmtInt(c.count)}</span>
            </motion.li>
          ))}
        </ol>
      )}
      <Sparkle size={36} color="var(--accent)" className="top-[24%] right-[8%]" delay={0.9} spin />
    <Sticker kind="constellation" size={96} className="top-[48%] right-[8%]" delay={1.4} tilt={0} />
      </SlideShell>
  );
}

export function BiggestSlide({ stats }: { stats: WrapStats }) {
  const m = stats.biggestMove!;
  const who = m.counterparty ? shortAddress(m.counterparty, 4) : "the network";
  return (
    <SlideShell className="items-center">
      <Headline className="self-start">Your biggest move</Headline>
      <div className="my-auto w-[min(66cqw,250px)]">
        <InstantPhoto
          src={momentArt(fmtAmount(m.amount), m.code, `${m.at}${m.amount}`)}
          alt={`${fmtAmount(m.amount)} ${m.code}`}
          caption={m.direction === "out" ? `to ${who}` : `from ${who}`}
          date={fmtDay(m.at.slice(0, 10))}
          tilt={-3}
          developMs={2400}
          delay={300}
        />
      </div>
      <Lede className="self-start" delay={1.4}>
        On {fmtDay(m.at.slice(0, 10))} you {m.direction === "out" ? "sent" : "received"} {fmtAmount(m.amount)} {m.code}
        {m.usd > 0 ? `, worth about ${fmtUsd(m.usd)} at the time.` : "."}
      </Lede>
    <Sticker kind="comet" size={84} className="top-[11%] right-[6%]" delay={0.6} />
      </SlideShell>
  );
}
