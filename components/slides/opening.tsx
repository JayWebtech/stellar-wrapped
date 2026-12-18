"use client";

import { motion } from "motion/react";
import { ChristmasGiftButton } from "@/components/prestigeui/christmas-gift";
import { ScrambleText } from "@/components/prestigeui/scramble-text";
import { CinematicText } from "@/components/ui/CinematicText";
import { useStory } from "@/components/story/story";
import { shortAddress } from "@/lib/stellar/address";
import { fmtDay, fmtMonthYear, opLabel } from "@/lib/wrap/format";
import type { WrapStats } from "@/lib/wrap/types";
import { EASE_OUT, Lede, SlideShell, Sparkle } from "./kit";
import { Sticker } from "./stickers";

export function GiftSlide({ year }: { year: number }) {
  const { next, music } = useStory();
  return (
    <SlideShell className="items-center justify-center pb-16 text-center">
      <Sparkle size={34} color="var(--accent)" className="top-[18%] left-[12%]" delay={0.3} />
      <Sparkle size={18} color="var(--accent2)" className="top-[26%] right-[14%]" delay={0.5} />
      <Sparkle size={26} color="var(--accent2)" className="bottom-[20%] left-[16%]" delay={0.7} />
      <Sparkle size={40} color="var(--accent)" className="right-[10%] bottom-[14%]" delay={0.9} spin />
      <h1 className="type-display text-[clamp(34px,11cqw,52px)]">Your {year} is wrapped</h1>
      <Lede className="mx-auto mt-3 text-center" delay={0.3}>
        Drag the bow across to unwrap it.
      </Lede>
      <motion.div
        className="mt-8"
        initial={{ scale: 0.85, rotate: -4, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 180, damping: 16, delay: 0.2 }}
      >
        <ChristmasGiftButton
          label={`Your ${year}`}
          gift="On Stellar"
          className="w-[min(72cqw,300px)]"
          onPointerDown={() => music.play()}
          action={async () => {
            music.play();
            await new Promise((r) => setTimeout(r, 1100));
            next();
          }}
        />
      </motion.div>
    </SlideShell>
  );
}

export function IntroSlide({ stats, resolvedFrom }: { stats: WrapStats; resolvedFrom?: string }) {
  const name = resolvedFrom ?? stats.homeDomain;
  return (
    <SlideShell className="justify-between">
      <div>
        <motion.div
          className="type-huge -ml-1 text-[clamp(120px,40cqw,190px)] text-[var(--accent)]"
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.9, ease: EASE_OUT }}
        >
          {stats.year}
        </motion.div>
        <CinematicText as="h2" className="type-huge mt-2 text-[clamp(52px,16cqw,76px)]" delay={0.35}>
          on stellar
        </CinematicText>
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2" data-no-tap>
          <span className="rounded-full bg-[var(--fg)] px-4 py-2 text-[15px] font-semibold text-[var(--bg)] tabular-nums">
            <ScrambleText text={name ? name : shortAddress(stats.account, 6)} duration={1100} />
          </span>
          {stats.createdAt && (
            <span className="rounded-full border-2 border-[var(--fg)] px-4 py-1.5 text-[15px] font-semibold">
              on chain since {fmtMonthYear(stats.createdAt)}
            </span>
          )}
        </div>
        <Lede delay={1.2}>
          {stats.quiet
            ? "This year was a quiet one for this wallet. Let's look at what it's holding."
            : stats.firstOp
              ? `It all kicked off on ${fmtDay(stats.firstOp.at.slice(0, 10))} with ${opLabel(stats.firstOp.type)}. Here's what happened next.`
              : "Here's what you got up to."}
        </Lede>
      </div>
    <Sticker kind="planet" size={132} className="top-[42%] right-[6%]" delay={1.2} tilt={-6} />
      <Sticker kind="comet" size={72} className="top-[52%] left-[10%]" delay={1.5} tilt={8} />
      </SlideShell>
  );
}
