"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** "White Petals" by Keys of Moon (credited in the home footer). A missing file just hides the music button. */
export const MUSIC_SRC = "/audio/wrap-theme.mp3";
const TARGET_VOLUME = 0.7;

export interface Music {
  play: () => void;
  toggleMute: () => void;
  muted: boolean;
  available: boolean;
  playing: boolean;
}

export function useMusic(src = MUSIC_SRC): Music {
  const audio = useRef<HTMLAudioElement | null>(null);
  const fade = useRef(0);
  const [muted, setMuted] = useState(false);
  const [available, setAvailable] = useState(true);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const a = new Audio(src);
    a.loop = true;
    // Stream on play instead of pulling the whole track before the story starts.
    a.preload = "metadata";
    a.volume = 0;
    const onError = () => setAvailable(false);
    a.addEventListener("error", onError);
    audio.current = a;
    return () => {
      cancelAnimationFrame(fade.current);
      a.removeEventListener("error", onError);
      a.pause();
      a.removeAttribute("src");
      a.load();
    };
  }, [src]);

  const play = useCallback(() => {
    const a = audio.current;
    if (!a || !a.paused || a.error) return;
    a.play()
      .then(() => {
        setPlaying(true);
        const start = performance.now();
        const step = (now: number) => {
          a.volume = Math.min(TARGET_VOLUME, ((now - start) / 1500) * TARGET_VOLUME);
          if (a.volume < TARGET_VOLUME) fade.current = requestAnimationFrame(step);
        };
        fade.current = requestAnimationFrame(step);
      })
      .catch(() => {
        // Blocked autoplay or unsupported file: stay silent.
      });
  }, []);

  const toggleMute = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      a.muted = false;
      setMuted(false);
      play();
      return;
    }
    a.muted = !a.muted;
    setMuted(a.muted);
  }, [play]);

  return { play, toggleMute, muted, available, playing };
}
