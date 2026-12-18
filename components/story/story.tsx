"use client";

import { AnimatePresence, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Download, Pause, Play, Share, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useMusic, type Music } from "./music";
import { PALETTES, paletteVars, type PaletteName } from "./palettes";
import { shareNode } from "./share";

export interface SlideDef {
  id: string;
  label: string;
  palette: PaletteName;
  /** ms before auto-advance; null waits for the person. */
  duration: number | null;
  render: () => ReactNode;
}

interface StoryApi {
  next: () => void;
  prev: () => void;
  goTo: (i: number) => void;
  music: Music;
  share: () => void;
}

const StoryContext = createContext<StoryApi | null>(null);

export function useStory(): StoryApi {
  const ctx = useContext(StoryContext);
  if (!ctx) throw new Error("useStory outside <Story>");
  return ctx;
}

const HOLD_MS = 220;
const INTERACTIVE = "button, a, input, select, textarea, [role='region'], [data-no-tap]";

function Segment({ state, progress, manual }: { state: "done" | "active" | "todo"; progress: MotionValue<number>; manual: boolean }) {
  const scale = useTransform(progress, (p) => (state === "done" || (state === "active" && manual) ? 1 : state === "todo" ? 0 : p));
  return (
    <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--fg)_28%,transparent)]">
      <motion.div className="h-full origin-left rounded-full bg-[var(--fg)]" style={{ scaleX: scale }} />
    </div>
  );
}

export function Story({ slides, shareName }: { slides: SlideDef[]; shareName: string }) {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [saving, setSaving] = useState<null | "share" | "download">(null);
  const [saved, setSaved] = useState(false);
  const sharing = saving !== null;
  const progress = useMotionValue(0);
  const frame = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; timer: number; held: boolean } | null>(null);
  const music = useMusic();

  const slide = slides[index];
  const palette = PALETTES[slide.palette];
  const paused = held || userPaused || hidden || sharing;

  const goTo = useCallback((i: number) => setIndex(Math.max(0, Math.min(slides.length - 1, i))), [slides.length]);
  const next = useCallback(() => setIndex((i) => Math.min(slides.length - 1, i + 1)), [slides.length]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  const save = useCallback(
    async (mode: "share" | "download") => {
      if (!frame.current || sharing) return;
      setSaving(mode);
      const result = await shareNode(frame.current, `${shareName}-${String(index + 1).padStart(2, "0")}-${slide.id}.png`, palette.bg, mode);
      setSaving(null);
      if (result === "downloaded") {
        setSaved(true);
        setTimeout(() => setSaved(false), 1800);
      }
    },
    [index, palette.bg, shareName, sharing, slide.id],
  );
  const share = useCallback(() => save("share"), [save]);

  // Auto-advance clock.
  useEffect(() => {
    progress.set(0);
  }, [index, progress]);
  useEffect(() => {
    if (slide.duration === null || paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const p = progress.get() + (now - last) / slide.duration!;
      last = now;
      if (p >= 1) {
        progress.set(1);
        next();
        return;
      }
      progress.set(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [slide, paused, progress, next]);

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input, textarea")) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " " && !(e.target as HTMLElement)?.closest?.("button, a")) {
        e.preventDefault();
        setUserPaused((p) => !p);
      } else return;
      music.play();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, music]);

  const onPointerDown = (e: React.PointerEvent) => {
    music.play(); // first gesture unlocks audio
    if ((e.target as HTMLElement).closest(INTERACTIVE)) return;
    const timer = window.setTimeout(() => {
      if (press.current) press.current.held = true;
      setHeld(true);
    }, HOLD_MS);
    press.current = { x: e.clientX, timer, held: false };
  };
  const endPress = (e: React.PointerEvent, cancelled = false) => {
    const p = press.current;
    if (!p) return;
    press.current = null;
    clearTimeout(p.timer);
    setHeld(false);
    if (p.held || cancelled) return;
    const rect = frame.current!.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width * 0.3) prev();
    else next();
  };

  const api: StoryApi = { next, prev, goTo, music, share };

  return (
    <StoryContext.Provider value={api}>
      <motion.div
        className="fixed inset-0 flex items-center justify-center"
        animate={{ backgroundColor: palette.bg }}
        transition={{ duration: 0.5 }}
      >
        <div className="absolute inset-0 hidden bg-black/45 wide:block" aria-hidden />
        <button
          type="button"
          onClick={prev}
          aria-label="Previous slide"
          className="relative mr-5 hidden size-11 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white wide:grid"
        >
          <ChevronLeft className="size-5" />
        </button>
        <motion.div
          ref={frame}
          role="group"
          aria-roledescription="story"
          aria-label="Your Stellar Wrapped"
          className="relative h-dvh w-full touch-manipulation overflow-hidden select-none [container-type:size] wide:h-[min(calc(100dvh-2rem),880px)] wide:w-auto wide:aspect-[9/16] wide:rounded-[28px] wide:shadow-[0_40px_120px_-30px_rgba(0,0,0,0.8)]"
          style={paletteVars(palette)}
          animate={{ backgroundColor: palette.bg }}
          transition={{ duration: 0.5 }}
          onPointerDown={onPointerDown}
          onPointerUp={(e) => endPress(e)}
          onPointerCancel={(e) => endPress(e, true)}
          onPointerLeave={(e) => press.current && endPress(e, true)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={slide.id}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            >
              {slide.render()}
            </motion.div>
          </AnimatePresence>

          {/* Chrome */}
          <div className="absolute inset-x-0 top-0 z-20 px-4 pt-[max(12px,env(safe-area-inset-top))] text-[var(--fg)]">
            <div className="flex gap-1" aria-hidden data-share-ignore>
              {slides.map((s, i) => (
                <Segment key={s.id} state={i < index ? "done" : i > index ? "todo" : "active"} progress={progress} manual={s.duration === null} />
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[13px] font-semibold tracking-tight [font-variation-settings:'wdth'_110]">stellar wrapped 26</span>
              <span className="sr-only" aria-live="polite">
                {`Slide ${index + 1} of ${slides.length}: ${slide.label}`}
              </span>
              <div className="ml-auto flex items-center gap-1.5" data-share-ignore>
                <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  aria-label={userPaused ? "Resume story" : "Pause story"}
                  className="grid size-9 place-items-center rounded-full bg-[color-mix(in_srgb,var(--fg)_14%,transparent)] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--fg)]"
                >
                  {userPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
                </button>
                {music.available && (
                  <button
                    type="button"
                    onClick={music.toggleMute}
                    aria-label={music.muted || !music.playing ? "Play music" : "Mute music"}
                    className="grid size-9 place-items-center rounded-full bg-[color-mix(in_srgb,var(--fg)_14%,transparent)] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--fg)]"
                  >
                    {music.muted || !music.playing ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                  </button>
                )}
                <Link
                  href="/"
                  aria-label="Close and start over"
                  className="grid size-9 place-items-center rounded-full bg-[color-mix(in_srgb,var(--fg)_14%,transparent)] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--fg)]"
                >
                  <X className="size-4" />
                </Link>
              </div>
            </div>
          </div>

          {slide.id !== "gift" && (
            <div
              className="absolute inset-x-0 bottom-0 z-20 flex justify-center gap-3 pb-[max(20px,env(safe-area-inset-bottom))]"
              data-share-ignore
            >
              {(
                [
                  { mode: "share", label: "Share", busy: "Saving…", Icon: Share },
                  { mode: "download", label: saved ? "Saved" : "Save", busy: "Saving…", Icon: saved ? Check : Download },
                ] as const
              ).map(({ mode, label, busy, Icon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => save(mode)}
                  disabled={sharing}
                  aria-label={mode === "download" ? "Save this slide as an image" : "Share this slide"}
                  className={cn(
                    "flex items-center gap-2.5 rounded-full py-1.5 pr-5 pl-1.5 text-[17px] font-bold uppercase tracking-tight text-[var(--fg)] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--fg)] [font-variation-settings:'wdth'_100]",
                    sharing && saving !== mode && "opacity-60",
                  )}
                >
                  <span className="grid size-10 place-items-center rounded-full bg-[var(--fg)] text-[var(--bg)]">
                    <Icon className="size-[18px]" strokeWidth={2.4} />
                  </span>
                  {saving === mode ? busy : label}
                </button>
              ))}
            </div>
          )}

        </motion.div>
        <button
          type="button"
          onClick={next}
          aria-label="Next slide"
          className="relative ml-5 hidden size-11 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white wide:grid"
        >
          <ChevronRight className="size-5" />
        </button>
      </motion.div>
    </StoryContext.Provider>
  );
}
