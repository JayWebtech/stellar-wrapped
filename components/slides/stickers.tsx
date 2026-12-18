"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * Space stickers drawn in SVG. They paint with the slide's palette variables,
 * so every slide gets its own colourway and the PNG export stays sharp.
 * Shapes outline in var(--fg) (set on the <svg>), fill with accent, accent2 or bg.
 */

const A = "var(--accent)";
const B = "var(--accent2)";
const BG = "var(--bg)";
const FG = "var(--fg)";

/** Four-point sparkle centred on (x, y). */
const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

const ART = {
  planet: (
    <>
      <path d="M6 64A54 15 -16 0 1 114 34" strokeWidth={10} />
      <path d="M6 64A54 15 -16 0 1 114 34" stroke={B} strokeWidth={5} />
      <circle cx="60" cy="50" r="34" fill={A} />
      <path d="M30 36q30 10 60 0M27 56q33 10 66 0" strokeWidth={3.5} />
      <path d="M6 64A54 15 -16 0 0 114 34" strokeWidth={10} />
      <path d="M6 64A54 15 -16 0 0 114 34" stroke={B} strokeWidth={5} />
      <path d={star(100, 96, 10)} fill={FG} stroke="none" />
    </>
  ),
  rocket: (
    <g transform="rotate(38 60 60)">
      <path d="M60 106q-10-6-8-22h16q2 16-8 22Z" fill={B} />
      <path d="M42 70 26 86l2-20 14-10ZM78 70l16 16-2-20-14-10Z" fill={B} />
      <path d="M60 6c18 14 24 44 16 78H44C36 50 42 20 60 6Z" fill={A} />
      <circle cx="60" cy="44" r="10" fill={BG} />
      <path d="M48 24q12-6 24 0" strokeWidth={3.5} />
    </g>
  ),
  comet: (
    <>
      <path d="M78 42 14 104" strokeWidth={9} stroke={B} />
      <path d="M70 32 20 76M90 56 52 102" strokeWidth={6} stroke={A} />
      <circle cx="84" cy="36" r="20" fill={A} />
      <circle cx="78" cy="31" r="5" fill={BG} stroke="none" />
      <path d={star(26, 26, 11)} fill={FG} stroke="none" />
    </>
  ),
  moon: (
    <>
      <path d="M70 12a46 46 0 1 0 38 72A38 38 0 0 1 70 12Z" fill={A} />
      <path d="M44 58q6 6 12 0" strokeWidth={3.5} />
      <circle cx="38" cy="78" r="4" fill={B} stroke="none" />
      <path d="M86 18h12l-12 14h12M100 2h8l-8 9h8" strokeWidth={3.5} />
    </>
  ),
  coin: (
    <>
      <circle cx="44" cy="44" r="30" fill={B} />
      <circle cx="70" cy="68" r="38" fill={A} />
      <circle cx="70" cy="68" r="28" strokeWidth={3} strokeDasharray="4 7" />
      <path d={star(70, 68, 17)} fill={FG} />
    </>
  ),
  satellite: (
    <g transform="rotate(-30 60 60)">
      <rect x="4" y="46" width="34" height="28" rx="3" fill={B} />
      <rect x="82" y="46" width="34" height="28" rx="3" fill={B} />
      <path d="M21 46v28M99 46v28M4 60h34M82 60h34" strokeWidth={3} />
      <path d="M38 60h44" />
      <rect x="44" y="42" width="32" height="36" rx="8" fill={A} />
      <path d="M60 42V28" />
      <path d="M46 20q14 14 28 0Z" fill={BG} />
      <path d="M38 8q22-14 44 0M46 0q14-8 28 0" strokeWidth={3.5} />
    </g>
  ),
  constellation: (
    <>
      <path d="M22 84 52 30l46 20-12 50Z" strokeWidth={3} strokeDasharray="2 8" />
      <path d={star(22, 84, 16)} fill={A} />
      <path d={star(52, 30, 12)} fill={B} />
      <path d={star(98, 50, 18)} fill={A} />
      <path d={star(86, 100, 10)} fill={B} />
      <path d="M60 72c-6-8-16-2-10 6l10 8 10-8c6-8-4-14-10-6Z" fill={FG} strokeWidth={2} />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type StickerKind = keyof typeof ART;

export function Sticker({
  kind,
  size = 96,
  className,
  delay = 0.6,
  tilt = -8,
}: {
  kind: StickerKind;
  size?: number;
  className?: string;
  delay?: number;
  tilt?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden
      className={cn("pointer-events-none absolute", className)}
      // Scale with the story frame, capped at the design size.
      style={{ width: `min(${size}px, ${(size / 3.9).toFixed(1)}cqw)`, aspectRatio: "1" }}
      initial={reduce ? false : { scale: 0.3, rotate: tilt - 30, opacity: 0 }}
      animate={{ scale: 1, rotate: tilt, opacity: 1 }}
      transition={{ delay, type: "spring", stiffness: 240, damping: 14 }}
    >
      <motion.svg
        viewBox="0 0 120 120"
        className="h-full w-full overflow-visible"
        fill="none"
        stroke={FG}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={reduce ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: delay + 0.8 }}
      >
        {ART[kind]}
      </motion.svg>
    </motion.div>
  );
}

/** Which sticker goes with each personality. */
export const PERSONA_STICKER: Record<string, StickerKind> = {
  soroban: "satellite",
  dex: "rocket",
  owl: "moon",
  mover: "rocket",
  collector: "planet",
  social: "constellation",
  steady: "comet",
  regular: "planet",
  lurker: "moon",
  dormant: "moon",
};
