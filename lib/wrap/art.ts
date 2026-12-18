// Generated cover art (SVG data URIs) so every asset gets its own "album cover".

const INKS: [string, string, string][] = [
  ["#000000", "#39f08b", "#7b3ff2"],
  ["#f2cb05", "#e3261c", "#20c7a6"],
  ["#2310c8", "#f4efe3", "#f45fd8"],
  ["#8c1d2c", "#f4efe3", "#f2cb05"],
  ["#f45fd8", "#000000", "#39f08b"],
  ["#20c7a6", "#000000", "#f2cb05"],
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Round every coordinate: server and browser engines can differ in the last float digit, which breaks hydration.
const uri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\d+\.\d+/g, (n) => (+n).toFixed(1)))}`;
const S = 400;
const C = S / 2;

function rays(bg: string, a: string, n: number, twist: number) {
  let p = "";
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + twist;
    const a1 = a0 + Math.PI / n;
    p += `<path d="M${C} ${C}L${C + Math.cos(a0) * 400} ${C + Math.sin(a0) * 400}L${C + Math.cos(a1) * 400} ${C + Math.sin(a1) * 400}Z" fill="${a}"/>`;
  }
  return `<rect width="${S}" height="${S}" fill="${bg}"/>${p}`;
}

function rings(bg: string, a: string, b: string, r: () => number) {
  let p = `<rect width="${S}" height="${S}" fill="${bg}"/>`;
  const cx = 120 + r() * 160;
  const cy = 120 + r() * 160;
  for (let i = 14; i > 0; i--) p += `<circle cx="${cx}" cy="${cy}" r="${i * 26}" fill="${i % 2 ? a : i % 4 === 0 ? b : bg}"/>`;
  return p;
}

function triangles(bg: string, a: string, b: string, r: () => number) {
  let p = `<rect width="${S}" height="${S}" fill="${bg}"/>`;
  const n = 6;
  const w = S / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const ox = x * w;
      const oy = y * w;
      const flip = (x + y) % 2 === 0;
      p += `<path d="M${ox} ${oy + (flip ? w : 0)}L${ox + w / 2} ${oy + (flip ? 0 : w)}L${ox + w} ${oy + (flip ? w : 0)}Z" fill="${r() > 0.86 ? b : a}"/>`;
    }
  return p;
}

function spiral(bg: string, a: string, b: string) {
  let p = `<rect width="${S}" height="${S}" fill="${bg}"/>`;
  for (let i = 0; i < 12; i++) {
    const s = S * 1.3 - i * 46;
    p += `<rect x="${C - s / 2}" y="${C - s / 2}" width="${s}" height="${s}" rx="${s * 0.12}" fill="${i % 2 ? bg : i % 3 === 0 ? b : a}" transform="rotate(${i * 9} ${C} ${C})"/>`;
  }
  return p;
}

function sparkle(cx: number, cy: number, r: number, fill: string) {
  const k = r * 0.16;
  return `<path d="M${cx} ${cy - r}C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy}C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r}C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy}C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r}Z" fill="${fill}"/>`;
}

/** A square cover for an asset: pattern + code, deterministic per asset. */
export function assetArt(code: string, key: string): string {
  const r = rng(hash(key));
  const [bg, a, b] = code === "XLM" ? INKS[0] : INKS[hash(key) % INKS.length];
  const motif = code === "XLM" ? 0 : hash(key + "m") % 4;
  const body =
    motif === 0
      ? rays(bg, a, 18, r() * 0.4) + sparkle(C, C, 120, b) + sparkle(C, C, 52, bg)
      : motif === 1
        ? rings(bg, a, b, r)
        : motif === 2
          ? triangles(bg, a, b, r)
          : spiral(bg, a, b);
  const label = esc(code.slice(0, 12));
  const size = label.length > 6 ? 46 : 64;
  return uri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">${body}` +
      `<rect x="20" y="${S - size - 44}" width="${label.length * size * 0.72 + 28}" height="${size + 24}" rx="8" fill="${bg}"/>` +
      `<text x="34" y="${S - 40}" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="${size}" fill="${a}" letter-spacing="-2">${label}</text></svg>`,
  );
}

/** Art for the "biggest move" instant photo: a burst with the amount on it. */
export function momentArt(amount: string, code: string, seed: string): string {
  const r = rng(hash(seed));
  const [bg, a, b] = INKS[2 + (hash(seed) % 3)];
  let spikes = "";
  const n = 22;
  let d = "";
  for (let i = 0; i <= n * 2; i++) {
    const ang = (i / (n * 2)) * Math.PI * 2;
    const rad = i % 2 ? 70 + r() * 30 : 170 + r() * 50;
    d += `${i ? "L" : "M"}${C + Math.cos(ang) * rad} ${C + Math.sin(ang) * rad}`;
  }
  spikes = `<path d="${d}Z" fill="${a}"/>`;
  const amt = esc(amount);
  const size = amt.length > 7 ? 54 : 72;
  return uri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="${bg}"/>${spikes}` +
      sparkle(70, 70, 34, b) +
      sparkle(338, 320, 26, b) +
      `<text x="${C}" y="${C + 8}" text-anchor="middle" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="${size}" fill="${bg}" letter-spacing="-2">${amt}</text>` +
      `<text x="${C}" y="${C + 52}" text-anchor="middle" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="30" fill="${bg}">${esc(code)}</text></svg>`,
  );
}
