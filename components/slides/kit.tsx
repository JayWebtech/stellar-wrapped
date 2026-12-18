"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { fmtInt } from "@/lib/wrap/format";

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/** Standard slide layout: room for the story chrome above and the share button below. */
export function SlideShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("absolute inset-0 flex flex-col px-6 pt-24 pb-28 text-[var(--fg)]", className)}>{children}</div>;
}

export function Lede({ children, className, delay = 0.5 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.6, ease: EASE_OUT }}
      className={cn("type-body max-w-[30ch] text-[17px] leading-snug text-[var(--muted)]", className)}
    >
      {children}
    </motion.p>
  );
}

export function Headline({ children, className, delay = 0.1 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.h2
      initial={{ opacity: 0, filter: "blur(10px)", y: 12 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ delay, duration: 0.7, ease: EASE_OUT }}
      className={cn("type-display text-[clamp(30px,9cqw,44px)]", className)}
    >
      {children}
    </motion.h2>
  );
}

export function CountUp({
  value,
  format = fmtInt,
  duration = 1.6,
  delay = 0.2,
  className,
  style,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration, delay, ease: EASE_OUT });
    return () => c.stop();
  }, [value, reduce, mv, duration, delay]);
  return (
    <motion.span className={className} style={style} aria-label={format(value)}>
      {text}
    </motion.span>
  );
}

/** The four-point star from the reference art. */
export function Sparkle({
  size = 24,
  color = "var(--accent2)",
  className,
  spin = false,
  delay = 0,
}: {
  size?: number;
  color?: string;
  className?: string;
  spin?: boolean;
  delay?: number;
}) {
  return (
    <motion.svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={cn("pointer-events-none absolute", spin && "motion-safe-spin", className)}
      style={spin ? { animation: "sparkle-spin 14s linear infinite" } : undefined}
      initial={{ scale: 0, rotate: -45 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ delay, type: "spring", stiffness: 260, damping: 14 }}
    >
      <path d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z" fill={color} />
    </motion.svg>
  );
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--bg)]", className)}>
      {children}
    </span>
  );
}
