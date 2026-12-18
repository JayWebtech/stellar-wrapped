"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { buildSlides } from "@/components/slides";
import { Story } from "@/components/story/story";
import { ThinkingLoader } from "@/components/ui/ThinkingLoader";
import { shortAddress } from "@/lib/stellar/address";
import { fmtInt } from "@/lib/wrap/format";
import { LOAD_PHASES, useWrap, type WrapState } from "@/lib/wrap/use-wrap";
import type { Network } from "@/lib/wrap/types";

export function WrapExperience({ address, network }: { address: string; network: Network }) {
  const [attempt, setAttempt] = useState(0);
  const state = useWrap(address, network, attempt);

  if (state.status === "loading") return <LoadingScreen opsRead={state.opsRead} phase={state.phase} />;
  if (state.status === "error") return <ErrorView state={state} address={address} network={network} retry={() => setAttempt((a) => a + 1)} />;
  return <Ready state={state} network={network} />;
}

function Ready({ state, network }: { state: Extract<WrapState, { status: "ready" }>; network: Network }) {
  const { stats, resolvedFrom } = state;
  const slides = useMemo(() => {
    const handle = resolvedFrom ?? stats.homeDomain ?? shortAddress(stats.account, 5);
    const path = `/wrap/${encodeURIComponent(resolvedFrom ?? stats.account)}${network === "testnet" ? "?network=testnet" : ""}`;
    const shareUrl = typeof window === "undefined" ? path : `${window.location.origin}${path}`;
    return buildSlides(stats, { handle, shareUrl, resolvedFrom });
  }, [stats, resolvedFrom, network]);
  return <Story slides={slides} shareName={`stellar-wrapped-${stats.year}`} />;
}

export function LoadingScreen({ opsRead = 0 }: { opsRead?: number; phase?: number }) {
  return (
    <main className="fixed inset-0 flex flex-col items-center justify-center gap-8 bg-klein px-6 text-bone">
      <motion.p
        className="type-huge text-center text-[clamp(56px,14vw,120px)]"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        wrapping
        <br />
        your year
      </motion.p>
      <ThinkingLoader phases={LOAD_PHASES} interval={1600} />
      <p className="type-body h-6 text-[15px] text-bone/75" aria-live="polite">
        {opsRead > 0 ? `${fmtInt(opsRead)} moves read so far` : ""}
      </p>
    </main>
  );
}

const TITLES: Record<string, string> = {
  invalid: "That address doesn't look right",
  contract: "Contracts aren't wrapped yet",
  muxed: "Use the base address",
  not_found: "Nothing here on this network",
  rate_limited: "Stellar is busy",
  network: "Can't reach Stellar",
  server: "Something went wrong",
};

function ErrorView({
  state,
  address,
  network,
  retry,
}: {
  state: Extract<WrapState, { status: "error" }>;
  address: string;
  network: Network;
  retry: () => void;
}) {
  const other: Network = network === "public" ? "testnet" : "public";
  const canRetry = state.kind === "rate_limited" || state.kind === "network" || state.kind === "server";
  return (
    <main className="fixed inset-0 flex flex-col justify-center gap-6 overflow-y-auto bg-oxblood px-6 py-16 text-bone sm:px-16">
      <h1 className="type-display max-w-[14ch] text-[clamp(36px,8vw,72px)]">{TITLES[state.kind]}</h1>
      <p className="type-body max-w-[42ch] text-[18px] text-bone/80">{state.message}</p>
      <p className="max-w-full truncate text-[15px] font-semibold text-bone/60">{address}</p>
      <div className="flex flex-wrap gap-3">
        {canRetry && (
          <button type="button" onClick={retry} className="h-12 rounded-full bg-bone px-6 font-bold text-oxblood transition-transform active:scale-95">
            Try again
          </button>
        )}
        {state.kind === "not_found" && (
          <Link
            href={`/wrap/${encodeURIComponent(address)}${other === "testnet" ? "?network=testnet" : ""}`}
            className="flex h-12 items-center rounded-full bg-bone px-6 font-bold text-oxblood transition-transform active:scale-95"
          >
            Try {other === "testnet" ? "testnet" : "mainnet"}
          </Link>
        )}
        <Link href="/" className="flex h-12 items-center rounded-full border-2 border-bone/50 px-6 font-bold transition-transform active:scale-95">
          Try another address
        </Link>
      </div>
    </main>
  );
}
