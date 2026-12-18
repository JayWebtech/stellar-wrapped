export interface Palette {
  bg: string;
  fg: string;
  accent: string;
  accent2: string;
  muted: string;
}

export const PALETTES = {
  night: { bg: "#000000", fg: "#ffffff", accent: "#39f08b", accent2: "#7b3ff2", muted: "rgba(255,255,255,0.72)" },
  sun: { bg: "#f2cb05", fg: "#000000", accent: "#e3261c", accent2: "#20c7a6", muted: "rgba(0,0,0,0.72)" },
  klein: { bg: "#2310c8", fg: "#f4efe3", accent: "#f2cb05", accent2: "#f45fd8", muted: "rgba(244,239,227,0.78)" },
  oxblood: { bg: "#8c1d2c", fg: "#f4efe3", accent: "#f2cb05", accent2: "#f45fd8", muted: "rgba(244,239,227,0.78)" },
  gum: { bg: "#f45fd8", fg: "#000000", accent: "#000000", accent2: "#2310c8", muted: "rgba(0,0,0,0.72)" },
  bone: { bg: "#f4efe3", fg: "#8c1d2c", accent: "#2310c8", accent2: "#e3261c", muted: "rgba(140,29,44,0.78)" },
} satisfies Record<string, Palette>;

export type PaletteName = keyof typeof PALETTES;

export function paletteVars(p: Palette): React.CSSProperties {
  return { "--bg": p.bg, "--fg": p.fg, "--accent": p.accent, "--accent2": p.accent2, "--muted": p.muted } as React.CSSProperties;
}
