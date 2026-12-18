import type { Metadata, Viewport } from "next";
import { Archivo, Outfit, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";

// Prestige UI components reference these two families.
const instrument = Instrument_Serif({ subsets: ["latin"], weight: ["400"], variable: "--font-instrument" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "Stellar Wrapped 2026",
  description: "Paste a Stellar wallet address and replay your 2026 on chain as a story.",
};

export const viewport: Viewport = {
  themeColor: "#2310c8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("dark h-full antialiased", archivo.variable, outfit.variable, instrument.variable)}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
