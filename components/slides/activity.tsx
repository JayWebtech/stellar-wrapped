"use client";

import { motion } from "motion/react";
import { RippleGrid } from "@/components/ui/RippleGrid";
import { clockPersona, fmtCompact, fmtDay, fmtInt, hourLabel, monthName } from "@/lib/wrap/format";
import type { WrapStats } from "@/lib/wrap/types";
import { CountUp, EASE_OUT, Headline, Lede, SlideShell, Sparkle } from "./kit";
import { Sticker } from "./stickers";

export function MovesSlide({ stats }: { stats: WrapStats }) {
  const weeks = Math.max(1, Math.ceil(stats.daily.length / 7));
  const perWeek = stats.totalOps / weeks;
  return (
    <>
      <div className="absolute inset-x-0 bottom-0 h-[55%] opacity-70 [mask-image:linear-gradient(to_top,black_40%,transparent)]" aria-hidden>
        <RippleGrid columns={11} rows={13} aspect="fill" autoInterval={1800} tapToRipple={false} showControls={false} hint={null} />
      </div>
      <SlideShell>
        <Lede delay={0.1} className="text-[19px]">
          This year you made
        </Lede>
        <CountUp
          value={stats.totalOps}
          format={(n) => fmtInt(n) + (stats.truncated ? "+" : "")}
          className="type-number mt-2 block text-[var(--accent)]"
          // Shrink as digits grow so "10,000+" still fits the frame.
          style={{ fontSize: `min(140px, ${Math.min(27, 118 / (fmtInt(stats.totalOps).length + (stats.truncated ? 1 : 0)) / 0.62).toFixed(1)}cqw)` }}
        />
        <Headline className="mt-3" delay={0.5}>
          moves on chain
        </Headline>
        <Lede delay={1.1} className="mt-5">
          {stats.truncated && stats.firstOp
            ? `That's only your latest ${fmtInt(stats.totalOps)}, going back to ${fmtDay(stats.firstOp.at.slice(0, 10))}. We stopped reading there, so the real number is bigger.`
            : `${fmtInt(stats.totalOps)} operations across ${fmtInt(stats.totalTxs)} transactions. That's about ${fmtCompact(perWeek)} every week.`}
        </Lede>
      <Sticker kind="rocket" size={104} className="right-[8%] bottom-[20%]" delay={1.4} tilt={0} />
      </SlideShell>
    </>
  );
}

export function DaysSlide({ stats }: { stats: WrapStats }) {
  const share = stats.activeDays / stats.daily.length;
  const r = 118;
  const circ = 2 * Math.PI * r;
  const streak = stats.longestStreak;
  return (
    <SlideShell>
      <Headline>You showed up on</Headline>
      <div className="relative mx-auto my-auto grid aspect-square w-[min(72cqw,280px)] place-items-center">
        <svg viewBox="0 0 280 280" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="140" cy="140" r={r} fill="none" stroke="var(--fg)" strokeOpacity="0.15" strokeWidth="22" />
          <motion.circle
            cx="140"
            cy="140"
            r={r}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: circ * (1 - Math.max(share, 0.02)) }}
            transition={{ duration: 1.8, delay: 0.3, ease: EASE_OUT }}
          />
        </svg>
        <div className="text-center">
          <CountUp value={stats.activeDays} className="type-number block text-[clamp(72px,22cqw,104px)]" />
          <span className="type-display text-xl">days</span>
        </div>
      </div>
      <Lede delay={1.2}>
        {Math.round(share * 100)}% of the year.{" "}
        {streak.days > 1 && streak.start && streak.end
          ? `Your longest streak was ${streak.days} days in a row, ${fmtDay(streak.start)} to ${fmtDay(streak.end)}.`
          : "You like to take your time between moves."}
      </Lede>
    <Sticker kind="comet" size={68} className="top-[58%] right-[5%]" delay={1.2} />
      </SlideShell>
  );
}

const MONTH_INITIALS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export function YearGridSlide({ stats }: { stats: WrapStats }) {
  const max = Math.max(...stats.daily);
  const level = (v: number) => (v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  const colors = ["color-mix(in srgb, var(--fg) 10%, transparent)", "#4a2a9e", "#7b3ff2", "#2fb87a", "#39f08b"];
  const y = stats.year;
  return (
    <SlideShell>
      <Headline>Your year, day by day</Headline>
      <div className="my-auto flex flex-col gap-[3px]" role="img" aria-label={`Activity grid for ${y}, busiest on ${stats.busiestDay ? fmtDay(stats.busiestDay.date) : "no day"}`}>
        {MONTH_INITIALS.map((m, mi) => {
          const days = new Date(Date.UTC(y, mi + 1, 0)).getUTCDate();
          const offset = Math.round((Date.UTC(y, mi, 1) - Date.UTC(y, 0, 1)) / 86_400_000);
          return (
            <div key={mi} className="flex items-center gap-[3px]">
              <span className="w-4 shrink-0 text-[11px] font-semibold text-[var(--muted)]">{m}</span>
              {Array.from({ length: 31 }, (_, d) => {
                const v = d < days ? stats.daily[offset + d] : -1;
                const isPeak = stats.busiestDay?.date === new Date(Date.UTC(y, mi, d + 1)).toISOString().slice(0, 10) && v > 0;
                return (
                  <motion.span
                    key={d}
                    className="aspect-square flex-1 rounded-[2px]"
                    style={{
                      background: v < 0 ? "transparent" : isPeak ? "var(--fg)" : colors[level(v)],
                      boxShadow: isPeak ? "0 0 0 2px var(--accent2), 0 0 14px var(--accent)" : undefined,
                    }}
                    initial={{ opacity: 0, scale: 0.3 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.15 + mi * 0.06 + d * 0.006, duration: 0.3 }}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
      {stats.busiestDay && (
        <Lede delay={1.3}>
          {fmtDay(stats.busiestDay.date)} was your busiest day, with {fmtInt(stats.busiestDay.count)} moves. Whatever happened, it was a lot.
        </Lede>
      )}
    </SlideShell>
  );
}

export function MonthsSlide({ stats }: { stats: WrapStats }) {
  const max = Math.max(1, ...stats.monthly);
  const peak = stats.busiestMonth!;
  return (
    <SlideShell>
      <Headline>{monthName(peak.month)} was your month</Headline>
      <Lede className="mt-3" delay={0.4}>
        {fmtInt(peak.count)} moves in {monthName(peak.month)} alone.
      </Lede>
      <div className="mt-auto flex h-[46%] items-end gap-[5px]" role="img" aria-label="Moves per month">
        {stats.monthly.map((v, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            {i === peak.month && (
              <motion.span
                className="text-[13px] font-bold tabular-nums"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.2 }}
              >
                {fmtCompact(v)}
              </motion.span>
            )}
            <motion.div
              className="w-full origin-bottom rounded-t-[6px]"
              style={{
                height: `${Math.max(2, (v / max) * 100)}%`,
                background: i === peak.month ? "var(--fg)" : "color-mix(in srgb, var(--fg) 22%, transparent)",
              }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.3 + i * 0.05, duration: 0.7, ease: EASE_OUT }}
            />
            <span className="text-[11px] font-bold">{MONTH_INITIALS[i]}</span>
          </div>
        ))}
      </div>
      <Sparkle size={30} color="var(--accent2)" className="top-[30%] right-[12%]" delay={0.8} spin />
    </SlideShell>
  );
}

export function ClockSlide({ stats }: { stats: WrapStats }) {
  const peak = stats.peakHour!;
  const max = Math.max(1, ...stats.hourly);
  const who = clockPersona(peak.hour);
  return (
    <SlideShell>
      <Headline>{who.name}</Headline>
      <div className="relative mx-auto my-auto aspect-square w-[min(80cqw,300px)]">
        <svg viewBox="-150 -150 300 300" className="absolute inset-0" role="img" aria-label={`Most active around ${hourLabel(peak.hour)}`}>
          {Array.from({ length: 96 }, (_, i) => {
            const a = (i / 96) * Math.PI * 2 - Math.PI / 2;
            const long = i % 4 === 0;
            return (
              <line
                key={`t${i}`}
                x1={Math.cos(a) * 140}
                y1={Math.sin(a) * 140}
                x2={Math.cos(a) * (long ? 128 : 134)}
                y2={Math.sin(a) * (long ? 128 : 134)}
                stroke="var(--fg)"
                strokeOpacity={long ? 0.6 : 0.3}
                strokeWidth={long ? 2 : 1}
              />
            );
          })}
          {stats.hourly.map((v, h) => {
            const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
            const len = 10 + (v / max) * 50;
            return (
              <motion.line
                key={h}
                x1={Math.cos(a) * 66}
                y1={Math.sin(a) * 66}
                x2={Math.cos(a) * (66 + len)}
                y2={Math.sin(a) * (66 + len)}
                stroke={h === peak.hour ? "var(--accent)" : "var(--fg)"}
                strokeOpacity={h === peak.hour ? 1 : 0.35 + (v / max) * 0.5}
                strokeWidth={9}
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.2 + h * 0.035, duration: 0.6, ease: EASE_OUT }}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <span className="type-number text-[clamp(28px,10cqw,40px)] text-[var(--accent)]">{hourLabel(peak.hour)}</span>
        </div>
      </div>
      <Lede delay={1.1}>
        {who.line} Your peak hour was {hourLabel(peak.hour)}, with {fmtInt(peak.count)} moves.
      </Lede>
    </SlideShell>
  );
}
