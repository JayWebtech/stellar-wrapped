"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ShineButton } from "@/components/prestigeui/shine-button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { parseAddress } from "@/lib/stellar/address";
import { assetArt } from "@/lib/wrap/art";
import { USDC_ISSUER } from "@/lib/wrap/stats";
import type { Network } from "@/lib/wrap/types";

export const SAMPLE_WALLET = "GAZJE2M4TYMBD3XPD6PDSPW34ENASR7ZR3UTV3WDLSHBRUTQTJPE7M6N";

const TILES = [
  assetArt("XLM", "XLM"),
  assetArt("USDC", `USDC:${USDC_ISSUER}`),
  assetArt("AQUA", "AQUA:x"),
  assetArt("yXLM", "yXLM:y"),
  assetArt("EURC", "EURC:z"),
];

function Tile({ i, delay }: { i: number; delay: number }) {
  return (
    <motion.img
      src={TILES[i]}
      alt=""
      aria-hidden
      className="h-[0.8em] w-[0.8em] shrink-0 rounded-[0.08em] object-cover"
      initial={{ scale: 0, rotate: -15 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ delay, type: "spring", stiffness: 240, damping: 14 }}
    />
  );
}

const LINES: { words: string[]; tiles: [number, number][]; align: "start" | "end" }[] = [
  { words: ["your", "year"], tiles: [[2, 0]], align: "start" },
  { words: ["on", "stellar"], tiles: [[0, 1]], align: "end" },
  { words: ["unwrapped"], tiles: [[1, 2], [1, 3]], align: "start" },
];

export function Home() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [network, setNetwork] = useState<Network>("public");
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errorId = useId();

  const go = (raw: string) => {
    const parsed = parseAddress(raw);
    if (parsed.kind === "invalid") {
      setError(raw.trim() ? "That doesn't look like a Stellar address. Wallet addresses start with G and are 56 characters." : "Paste a wallet address first.");
      return;
    }
    if (parsed.kind === "contract") {
      setError("That's a contract address. Wraps work for wallet addresses (starting with G) for now.");
      return;
    }
    if (parsed.kind === "muxed") {
      setError("That's a muxed address. Paste the base wallet address that starts with G.");
      return;
    }
    setError(null);
    router.push(`/wrap/${encodeURIComponent(parsed.value)}${network === "testnet" ? "?network=testnet" : ""}`);
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-klein text-bone">
      <header className="flex items-center justify-between px-5 pt-5 sm:px-10">
        <span className="text-[15px] font-semibold tracking-tight [font-variation-settings:'wdth'_110]">stellar wrapped 26</span>
      </header>

      <h1 className="sr-only">Your year on Stellar, unwrapped</h1>
      <div className="type-huge mt-10 flex flex-col text-[clamp(64px,15.5vw,220px)] sm:mt-6" aria-hidden>
        {LINES.map((line, li) => (
          <motion.div
            key={li}
            className="flex items-center gap-[0.2em] px-3 whitespace-nowrap sm:px-8"
            style={{ justifyContent: line.align === "start" ? "flex-start" : "flex-end" }}
            initial={{ x: line.align === "start" ? -80 : 80, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.1 + li * 0.15, type: "spring", stiffness: 110, damping: 18 }}
          >
            {line.words.map((w, wi) => (
              <span key={wi} className="flex items-center gap-[0.12em]">
                {line.tiles.filter(([at]) => at === wi).map(([, t]) => (
                  <Tile key={t} i={t} delay={0.5 + li * 0.15 + t * 0.05} />
                ))}
                <span>{w}</span>
              </span>
            ))}
            {line.tiles.filter(([at]) => at === line.words.length).map(([, t]) => (
              <Tile key={t} i={t} delay={0.5 + li * 0.15 + t * 0.05} />
            ))}
          </motion.div>
        ))}
      </div>

      <motion.form
        className="relative z-10 mx-5 mt-10 mb-16 max-w-[640px] sm:mx-10"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7, duration: 0.6 }}
        onSubmit={(e) => {
          e.preventDefault();
          go(value);
        }}
        noValidate
      >
        <label htmlFor={inputId} className="type-body block text-[18px] font-semibold">
          Paste a Stellar wallet address
        </label>
        <input
          id={inputId}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          placeholder="G… or name*domain.com"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className="mt-3 h-16 w-full rounded-2xl border-2 border-bone/40 bg-white/5 px-5 text-[17px] font-semibold tracking-tight text-bone placeholder:text-bone/45 focus:border-bone focus:outline-none aria-[invalid=true]:border-sun"
        />
        {error && (
          <p id={errorId} role="alert" className="mt-2 text-[15px] font-semibold text-sun">
            {error}
          </p>
        )}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="sm:w-[240px]">
            <SegmentedControl
              options={[
                { label: "Mainnet", value: "public" },
                { label: "Testnet", value: "testnet" },
              ]}
              value={network}
              onChange={(v) => setNetwork(v as Network)}
              compact={false}
            />
          </div>
          <ShineButton type="submit" className="h-14 bg-bone px-8 text-[17px] font-bold text-klein sm:ml-auto">
            Unwrap my year
          </ShineButton>
        </div>
        <p className="type-body mt-5 text-[15px] text-bone/75">
          Nothing to connect and nothing to sign. We read public data from Stellar&apos;s Horizon API.{" "}
          <button
            type="button"
            onClick={() => {
              setValue(SAMPLE_WALLET);
              go(SAMPLE_WALLET);
            }}
            className="font-semibold text-bone underline decoration-2 underline-offset-4 hover:text-sun"
          >
            Try a sample wallet
          </button>
        </p>
      </motion.form>
    </main>
  );
}
