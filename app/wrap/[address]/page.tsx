import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingScreen, WrapExperience } from "@/components/wrap/wrap-experience";
import { shortAddress } from "@/lib/stellar/address";
import type { Network } from "@/lib/wrap/types";

export async function generateMetadata({ params }: PageProps<"/wrap/[address]">): Promise<Metadata> {
  const { address } = await params;
  return { title: `Stellar Wrapped 2026: ${shortAddress(decodeURIComponent(address), 4)}` };
}

export default function WrapPage(props: PageProps<"/wrap/[address]">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <ResolvedWrap {...props} />
    </Suspense>
  );
}

async function ResolvedWrap({ params, searchParams }: PageProps<"/wrap/[address]">) {
  const { address } = await params;
  const { network } = await searchParams;
  const net: Network = network === "testnet" ? "testnet" : "public";
  return <WrapExperience address={decodeURIComponent(address)} network={net} />;
}
