"use client";

import { animate, type AnimationPlaybackControls } from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentPropsWithRef,
  type PointerEvent,
} from "react";
import { cn } from "@/lib/utils";

/*
 * Christmas Gift Button
 * Drag the bow and the wrapping tears open behind it, down to the tissue and the gift inside.
 * The ribbon is light: it leans back while it is pulled, swings past when it stops, and settles.
 * Everything is drawn on one canvas in units of a 428 x 76 box, and only while something moves.
 */

/* ------------------------------------------------------------------ */
/* Drawing kit                                                         */
/* ------------------------------------------------------------------ */

const W = 428;
const H = 76;
const MID = H / 2;

type Ctx = CanvasRenderingContext2D;
type Stops = [number, string][];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function lin(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: Stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
}

function pill(ctx: Ctx, x = 0, y = 0, w = W, h = H, r = h / 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

let family = "Geist, Arial, sans-serif";

function type(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  o: {
    size?: number;
    weight?: number;
    color?: string | CanvasGradient;
    spacing?: number;
    align?: CanvasTextAlign;
  } = {},
) {
  ctx.font = `${o.weight ?? 650} ${o.size ?? 23}px ${family}`;
  ctx.letterSpacing = `${o.spacing ?? -0.9}px`;
  ctx.textAlign = o.align ?? "center";
  ctx.textBaseline = "middle";
  if (o.color) ctx.fillStyle = o.color;
  ctx.fillText(text, x, y);
}

/** A button-sized material, painted pixel by pixel once and kept. */
const cache = new Map<string, HTMLCanvasElement>();
function texture(
  key: string,
  pixel: (x: number, y: number, noise: number, slow: number) => [number, number, number, number?],
) {
  const found = cache.get(key);
  if (found) return found;
  const S = 2;
  const c = document.createElement("canvas");
  c.width = W * S;
  c.height = H * S;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const image = ctx.createImageData(c.width, c.height);
  let seed = 4177;
  for (let row = 0; row < c.height; row++) {
    let slow = 0;
    for (let col = 0; col < c.width; col++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 4294967296 - 0.5;
      slow += (noise - slow) * 0.06;
      const [r, g, b, a = 255] = pixel(col / S, row / S, noise, slow);
      const i = (row * c.width + col) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = a;
    }
  }
  ctx.putImageData(image, 0, 0);
  cache.set(key, c);
  return c;
}

function shadowed(ctx: Ctx, draw: () => void, dx = 1.5, dy = 2.6, blur = 4, color = "rgba(10,12,10,.55)") {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * 3;
  ctx.shadowOffsetX = dx * 3;
  ctx.shadowOffsetY = dy * 3;
  draw();
  ctx.restore();
}

/** A sprig of fir, the print on the wrapping paper. */
function sprig(ctx: Ctx, x: number, y: number, turn: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(size, size);
  ctx.lineCap = "round";
  ctx.lineWidth = 1.15;
  ctx.strokeStyle = "#d9c48d";
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.lineTo(0, -7);
  for (let i = 0; i < 4; i++) {
    const at = 4.6 - i * 3.2;
    const w = 4.9 - i * 0.85;
    ctx.moveTo(-w, at - 3.2);
    ctx.lineTo(0, at);
    ctx.lineTo(w, at - 3.2);
  }
  ctx.stroke();
  ctx.fillStyle = "#e25a43";
  for (const bx of [-1.7, 1.7]) {
    ctx.beginPath();
    ctx.arc(bx, 7.4, 1.35, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Layers that never change, drawn once                                */
/* ------------------------------------------------------------------ */

const SCALE = 3;
const PAD_X = 24;
const PAD_TOP = 22;
const PAD_BOTTOM = 58; // room for the scraps to fall
const START = 60;
const END = 390; // the bow's loop meets the end of the box

/** Text that shrinks to fit `room`, and reads the right way round when the art is mirrored. */
function fitted(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  room: number,
  mirrored: boolean,
  o: Parameters<typeof type>[4] & { size: number },
) {
  ctx.save();
  ctx.translate(x, y);
  if (mirrored) ctx.scale(-1, 1);
  const fit = Math.min(1, room / Math.max(1, measure(ctx, text, o.size, o.weight, o.spacing)));
  ctx.scale(fit, fit);
  type(ctx, text, 0, 0, o);
  ctx.restore();
}

function measure(ctx: Ctx, text: string, size: number, weight = 650, spacing = -0.9) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.letterSpacing = `${spacing}px`;
  return ctx.measureText(text).width;
}

function sheet(draw: (ctx: Ctx) => void, pad = 0) {
  const c = document.createElement("canvas");
  c.width = (W + pad * 2) * SCALE;
  c.height = (H + pad * 2) * SCALE;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.setTransform(SCALE, 0, 0, SCALE, pad * SCALE, pad * SCALE);
    draw(ctx);
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Inside the box: creased tissue, crinkled paper, the gift            */
/* ------------------------------------------------------------------ */

function seeded(seed: number) {
  let n = seed;
  return (from = 0, to = 1) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return from + ((to - from) * n) / 4294967296;
  };
}

/** A strip of crinkle-cut paper: folded like a concertina, so each length catches the light differently. */
function crinkle(ctx: Ctx, x: number, y: number, angle: number, folds: number, width: number, tones: [string, string]) {
  const step = 3.1;
  const point = (i: number): [number, number] => [
    (i - folds / 2) * step,
    (i % 2 ? 1 : -1) * 1.15 + Math.sin(i * 0.55) * 1.4,
  ];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  shadowed(
    ctx,
    () => {
      ctx.beginPath();
      for (let i = 0; i <= folds; i++) ctx.lineTo(...point(i));
      ctx.lineWidth = width;
      ctx.strokeStyle = tones[1];
      ctx.stroke();
    },
    0.3,
    0.9,
    1.1,
    "rgba(70,36,8,.55)",
  );
  for (let i = 0; i < folds; i++) {
    const [ax, ay] = point(i);
    const [bx, by] = point(i + 1);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineWidth = width;
    ctx.strokeStyle = tones[i % 2];
    ctx.stroke();
  }
  ctx.restore();
}

function star(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const d = i % 2 ? r * 0.3 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

function packing(ctx: Ctx, gift: string, mirrored: boolean) {
  const random = seeded(90210);
  ctx.drawImage(
    texture("tissue", (_x, y, n, s) => {
      const v = n * 7 + s * 4 - Math.abs(y - MID) * 0.12;
      return [250 + v, 240 + v, 217 + v];
    }),
    0,
    0,
    W,
    H,
  );

  // Tissue: crumpled once and smoothed out, so it is all small facets, each catching its own light.
  const cols = 15;
  const rows = 3;
  const points: [number, number][][] = [];
  for (let c = 0; c <= cols; c++) {
    const column: [number, number][] = [];
    for (let k = 0; k <= rows; k++) {
      const x = (c / cols) * (W + 60) - 30 + (k % 2 ? 15 : 0) + random(-12, 12);
      column.push([x, (k / rows) * (H + 16) - 8 + (k % rows ? random(-10, 10) : 0)]);
    }
    points.push(column);
  }
  const facet = (a: [number, number], b: [number, number], c: [number, number]) => {
    const light = random(-1, 1);
    const path = new Path2D();
    path.moveTo(...a);
    path.lineTo(...b);
    path.lineTo(...c);
    path.closePath();
    const mx = (b[0] + c[0]) / 2;
    const my = (b[1] + c[1]) / 2;
    const tone = light > 0 ? `rgba(255,255,255,${light * 0.75})` : `rgba(158,112,54,${-light * 0.22})`;
    const clear = light > 0 ? "rgba(255,255,255,0)" : "rgba(158,112,54,.02)";
    ctx.fillStyle = lin(ctx, a[0], a[1], mx, my, [
      [0, tone],
      [1, clear],
    ]);
    ctx.fill(path);
    ctx.lineWidth = 0.55;
    ctx.strokeStyle = light > 0 ? "rgba(255,255,255,.45)" : "rgba(146,102,46,.09)";
    ctx.stroke(path);
  };
  for (let c = 0; c < cols; c++) {
    for (let k = 0; k < rows; k++) {
      const a = points[c][k];
      const b = points[c + 1][k];
      const d = points[c][k + 1];
      const e = points[c + 1][k + 1];
      if ((c + k) % 2) {
        facet(a, b, e);
        facet(e, d, a);
      } else {
        facet(b, d, a);
        facet(d, b, e);
      }
    }
  }

  // The words set how much room the print and the paper strips have.
  const size = 31;
  const room = 236;
  const half = Math.min(room, measure(ctx, gift, size, 740, -1)) / 2 + 12;
  const centre = W / 2;
  const clear = (x: number, y: number, room: number) =>
    Math.abs(x - centre) > half + room || Math.abs(y - MID) > 19 + room;

  // Gold stars printed on the tissue.
  for (let i = 0; i < 26; i++) {
    const x = 10 + i * 16.4 + random(-4, 4);
    const y = [24, 50, 37][i % 3] + random(-4, 4);
    const r = i % 4 === 0 ? 3.6 : random(1.7, 2.5);
    if (!clear(x, y, 3)) continue;
    ctx.fillStyle = lin(ctx, x - r, y - r, x + r, y + r, [
      [0, "#e7c877"],
      [0.5, "#c79a3e"],
      [1, "#a87b28"],
    ]);
    star(ctx, x, y, r);
  }

  // Crinkled paper tucked along both edges, thicker towards the ends of the box.
  const papers: [string, string][] = [
    ["#d2343a", "#9f161d"],
    ["#e6c578", "#b98d38"],
    ["#fffaf0", "#ddceb0"],
    ["#d2343a", "#9f161d"],
    ["#2f6e50", "#1a4633"],
  ];
  for (let i = 0; i < 92; i++) {
    const x = (i / 91) * (W + 8) - 4 + random(-5, 5);
    const end = clamp((Math.abs(x - centre) - 128) / 86);
    const inward = random(-5, 3.5) + end * random(0, 9);
    const y = i % 2 ? 11.5 + inward : H - 11.5 - inward;
    crinkle(
      ctx,
      x,
      y,
      random(-0.5, 0.5),
      4 + Math.floor(random(0, 6)),
      random(1.7, 2.5),
      papers[Math.floor(random(0, papers.length))],
    );
  }

  // Pressed into the tissue: a light lower lip, then the ink.
  const ink = { size, weight: 740, spacing: -1 };
  fitted(ctx, gift, centre, 40.3, room, mirrored, { ...ink, color: "rgba(255,255,255,.95)" });
  fitted(ctx, gift, centre, 39.2, room, mirrored, {
    ...ink,
    color: lin(ctx, 0, -13, 0, 13, [
      [0, "#b81b22"],
      [1, "#8f1017"],
    ]),
  });
}

const tagPath = () =>
  new Path2D(
    "M137 17.5 H334 Q337 17.5 337 20.5 V56 Q337 59 334 59 H137 L123 47.5 Q121.5 46 121.5 44 V32.5 Q121.5 30.5 123 29 Z",
  );

function drawTag(ctx: Ctx, label: string, mirrored: boolean) {
  shadowed(
    ctx,
    () => {
      ctx.fillStyle = lin(ctx, 0, 17, 0, 59, [
        [0, "#fffdf6"],
        [1, "#f1e9d8"],
      ]);
      ctx.fill(tagPath());
    },
    1,
    2,
    3,
    "rgba(2,16,8,.6)",
  );
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = "rgba(190,40,40,.55)";
  ctx.stroke(new Path2D("M140 21.5 H333 V55 H140 L126 44 V32.5 Z"));
  ctx.fillStyle = "#c8a65a";
  ctx.beginPath();
  ctx.arc(134, MID + 0.4, 4, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#1d4534";
  ctx.beginPath();
  ctx.arc(134, MID + 0.4, 2.2, 0, 7);
  ctx.fill();
  fitted(ctx, label, 236, 39, 182, mirrored, { size: 23, color: "#23241f" });
}

type GiftSheets = {
  ground: HTMLCanvasElement;
  wrap: HTMLCanvasElement;
  tag: HTMLCanvasElement;
  inside: HTMLCanvasElement;
  edge: HTMLCanvasElement;
};

let shared: Pick<GiftSheets, "ground" | "wrap" | "edge"> | undefined;

function makeSheets(label: string, gift: string, font: string, mirrored: boolean): GiftSheets {
  family = font;
  shared ??= boxSheets();
  return {
    ...shared,
    tag: sheet((ctx) => drawTag(ctx, label, mirrored)),
    inside: sheet((ctx) => packing(ctx, gift, mirrored)),
  };
}

function boxSheets() {
  return {
    // Contact shadow on the page.
    ground: sheet((ctx) => {
      ctx.shadowColor = "rgba(41,45,39,.42)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = "#1c4433";
      pill(ctx, 5, 2, W - 10, H - 3);
      ctx.fill();
    }, 20),
    wrap: sheet((ctx) => {
      ctx.drawImage(
        texture("wrap", (px, y, n, s) => {
          const v = n * 6 + s * 12 - y * 0.12 + Math.sin(px * 0.021) * 3;
          return [24 + v, 74 + v, 54 + v];
        }),
        0,
        0,
        W,
        H,
      );
      for (let i = 0; i < 17; i++) {
        for (let j = 0; j < 3; j++) {
          // None behind the tag, where only a tip would show.
          if (j === 1 && i > 2 && i < 12) continue;
          sprig(ctx, i * 28 + (j % 2 ? 14 : 0) - 4, 7 + j * 31, ((i * 37 + j * 53) % 9) * 0.17 - 0.7, 0.92);
        }
      }
      ctx.fillStyle = lin(ctx, 0, 0, 0, H, [
        [0, "rgba(255,255,255,.12)"],
        [0.3, "rgba(255,255,255,0)"],
      ]);
      ctx.fillRect(0, 0, W, H);
    }),
    // Light along the top edge and shade along the bottom.
    edge: sheet((ctx) => {
      pill(ctx);
      ctx.clip();
      for (const [dy, color, blur] of [
        [2.4, "rgba(255,255,255,.26)", 5],
        [-2.2, "rgba(0,0,0,.5)", 8],
      ] as const) {
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = blur * 3;
        ctx.shadowOffsetY = dy * 3;
        ctx.beginPath();
        ctx.rect(-60, -60, W + 120, H + 120);
        ctx.roundRect(0, 0, W, H, H / 2);
        ctx.fillStyle = "#000";
        ctx.fill("evenodd");
        ctx.restore();
      }
    }),
  };
}

/* ------------------------------------------------------------------ */
/* The ribbon                                                          */
/* ------------------------------------------------------------------ */

type Ribbon = {
  /** How far the bow leans behind its travel, in radians. */
  sway: number;
  /** How full the loops are: 1 at rest. */
  puff: number;
};

const TAILS = [
  [-1, "M-2 2 C-8 10 -16 15 -25 29 L-16.5 27.5 L-13 35 C-7 23 0 16 3 6 Z"],
  [1, "M2 2 C9 9 18 14 28 26 L19.5 26.5 L17 34 C10 22 2 16 -2 6 Z"],
] as const;

function bow(ctx: Ctx, x: number, { sway, puff }: Ribbon, edge: HTMLCanvasElement) {
  // The band follows the box's curve a little as it is dragged.
  ctx.save();
  ctx.translate(x, 0);
  const bend = -sway * 9;
  const band = (inset: number) => {
    const w = 10 - inset;
    const path = new Path2D();
    path.moveTo(-w + bend, -4);
    path.quadraticCurveTo(-w - bend, MID, -w + bend, H + 4);
    path.lineTo(w + bend, H + 4);
    path.quadraticCurveTo(w - bend, MID, w + bend, -4);
    path.closePath();
    return path;
  };
  ctx.save();
  pill(ctx, -x, 0);
  ctx.clip();
  shadowed(
    ctx,
    () => {
      ctx.fillStyle = lin(ctx, -10, 0, 10, 0, [
        [0, "#97131a"],
        [0.2, "#cf2a2f"],
        [0.45, "#ee6159"],
        [0.62, "#d02b30"],
        [1, "#850e14"],
      ]);
      ctx.fill(band(0));
    },
    1.6,
    1,
    3.5,
    "rgba(2,16,8,.65)",
  );
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = "rgba(255,206,190,.45)";
  ctx.stroke(band(1.6));
  ctx.restore();
  // The box's own light and shade falls on the band, but not on the bow, which stands clear of it.
  ctx.drawImage(edge, -x, 0, W, H);

  ctx.translate(0, MID);

  // Tails swing the most.
  for (const [side, path] of TAILS) {
    ctx.save();
    ctx.rotate(sway * (side < 0 ? 1.15 : 0.9));
    shadowed(
      ctx,
      () => {
        ctx.fillStyle = lin(ctx, side * 2, 4, side * 25, 24, [
          [0, "#8e1016"],
          [0.22, "#c9242a"],
          [0.42, "#f2685f"],
          [0.54, "#d62e33"],
          [0.8, "#a5151c"],
          [1, "#6f0a10"],
        ]);
        ctx.fill(new Path2D(path));
      },
      1.6,
      2.4,
      3,
      "rgba(2,16,8,.65)",
    );
    ctx.restore();
  }

  // Loops: the one in front is pressed by the pull, the one behind is drawn out.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(sway * 0.22);
    const push = 1 + side * sway * 0.2;
    ctx.scale(side * puff * push, puff * (2 - push));
    shadowed(
      ctx,
      () => {
        ctx.fillStyle = lin(ctx, 6, -26, 34, 14, [
          [0, "#a8161d"],
          [0.2, "#d8353a"],
          [0.38, "#f67b70"],
          [0.52, "#dc3539"],
          [0.8, "#aa171e"],
          [1, "#790c12"],
        ]);
        ctx.fill(new Path2D("M1 -3 C9 -17 24 -31 36 -27 C47 -23 47 3 38 9.5 C28 15.5 10 7 1 4 Z"));
      },
      1.8,
      3,
      4.5,
      "rgba(2,16,8,.7)",
    );
    ctx.fillStyle = lin(ctx, 12, -16, 38, 2, [
      [0, "#4c060a"],
      [0.5, "#7c0e14"],
      [1, "#b3222a"],
    ]);
    ctx.fill(new Path2D("M10 -4 C18 -15 28 -21.5 34.5 -18.5 C40.5 -15 40 -1 34.5 3 C28 6.5 17 1.5 10 -4 Z"));
    ctx.lineCap = "round";
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(90,6,12,.6)";
    ctx.stroke(new Path2D("M4 -5 C9 -13 16 -19 22 -22 M5 5 C13 8.5 20 10.5 27 10.4"));
    ctx.strokeStyle = "rgba(255,200,188,.7)";
    ctx.stroke(new Path2D("M5.4 -7.4 C12 -17 21 -25 31 -26 M40.6 -22 C44.4 -15 43.4 -2 38.6 5"));
    ctx.restore();
  }

  shadowed(
    ctx,
    () => {
      ctx.fillStyle = lin(ctx, -9, -8, 9, 9, [
        [0, "#b81b22"],
        [0.3, "#f4746a"],
        [0.48, "#dc363a"],
        [1, "#7d0d13"],
      ]);
      ctx.fill(
        new Path2D(
          "M-8 -8.5 C-4 -10.6 4 -10.6 8 -8.5 C9.8 -4 9.8 4.6 8 9 C4 11 -4 11 -8 9 C-9.8 4.6 -9.8 -4 -8 -8.5 Z",
        ),
      );
    },
    0.8,
    2,
    3,
    "rgba(50,0,4,.75)",
  );
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = "rgba(96,8,14,.6)";
  ctx.stroke(new Path2D("M-3.4 -8.6 C-4.6 -3 -4.4 4 -3 9 M3.6 -8.8 C2.4 -3 2.8 4 4.2 9"));
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* The tear                                                            */
/* ------------------------------------------------------------------ */

const ragged = (x: number, seed: number) =>
  Math.sin(x * 0.11 + seed) * 1.7 + Math.sin(x * 0.37 + seed * 2.3) * 1.2 + Math.sin(x * 0.93 + seed * 4.1) * 0.75;

const bowX = (p: number) => mix(START, END, p);

/** The opening in the paper: closed at the bow, full height a little way behind it. */
function hole(x: number, grow: number) {
  const started = clamp((x - START) / 44);
  const open = started * started * (3 - 2 * started);
  const half = (at: number) => open * (1 - Math.exp(-Math.max(0, x + 4 - at) / 17));
  const path = new Path2D();
  path.moveTo(-6, MID - (25.5 - ragged(0, 1)) * half(-6) - grow * open);
  for (let at = 0; at <= x + 4; at += 1.6) {
    const h = half(at);
    path.lineTo(at, MID - (25.5 - ragged(at, 1)) * h - grow * Math.min(1, h * 2) * (1 + 0.5 * Math.sin(at * 0.51 + 1)));
  }
  for (let at = x + 4; at >= 0; at -= 1.6) {
    const h = half(at);
    path.lineTo(at, MID + (25.5 + ragged(at, 5)) * h + grow * Math.min(1, h * 2) * (1 + 0.5 * Math.sin(at * 0.43 + 4)));
  }
  path.lineTo(-6, MID + (25.5 + ragged(0, 5)) * half(-6) + grow * open);
  path.closePath();
  return path;
}

/* ------------------------------------------------------------------ */
/* Scraps of paper that fall out of the tear                           */
/* ------------------------------------------------------------------ */

type Scrap = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  size: number;
  tone: number;
  age: number;
};

const TONES = ["#2b6349", "#f6f1e4", "#1f5540", "#d9c48d"];
const SCRAP_LIFE = 0.95;

function newScrap(x: number, push: number): Scrap {
  const up = Math.random() < 0.5 ? -1 : 1;
  return {
    x: x - 12 - Math.random() * 12,
    y: MID + up * (8 + Math.random() * 14),
    vx: -30 - Math.random() * 60 - push * 50,
    vy: -70 - Math.random() * 60,
    turn: Math.random() * 6,
    spin: (Math.random() - 0.5) * 14,
    size: 1.5 + Math.random() * 1.9,
    tone: Math.floor(Math.random() * TONES.length),
    age: 0,
  };
}

function moveScraps(scraps: Scrap[], dt: number) {
  for (const s of scraps) {
    s.age += dt;
    s.vy += 430 * dt;
    // Paper drags on the air and flutters.
    s.vx *= 1 - 2.2 * dt;
    s.vy = Math.min(s.vy, 130);
    s.x += (s.vx + Math.sin(s.age * 13 + s.turn) * 14) * dt;
    s.y += s.vy * dt;
    s.turn += s.spin * dt;
  }
  return scraps.filter((s) => s.age < SCRAP_LIFE);
}

/* ------------------------------------------------------------------ */
/* One frame                                                           */
/* ------------------------------------------------------------------ */

function drawGift(ctx: Ctx, sheets: GiftSheets, p: number, ribbon: Ribbon, scraps: Scrap[]) {
  const x = bowX(p);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(SCALE, 0, 0, SCALE, PAD_X * SCALE, PAD_TOP * SCALE);

  ctx.drawImage(sheets.ground, -20, -20, W + 40, H + 40);

  ctx.save();
  pill(ctx);
  ctx.clip();
  ctx.drawImage(sheets.wrap, 0, 0, W, H);

  // The tag and its string, as far as the bow has not reached them.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, -4, W, H + 8);
  ctx.clip();
  ctx.drawImage(sheets.tag, 0, 0, W, H);
  if (x < 131) {
    const slack = 11 + (x - START) * 0.12;
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "#f1e7d0";
    ctx.beginPath();
    ctx.moveTo(x, MID);
    ctx.bezierCurveTo(mix(x, 133, 0.33), MID + slack, mix(x, 133, 0.66), MID + slack, 133, MID + 1);
    ctx.stroke();
  }
  ctx.restore();

  if (p > 0.0005) {
    shadowed(
      ctx,
      () => {
        ctx.fillStyle = "#f8f5ec";
        ctx.fill(hole(x, 1.9));
      },
      0,
      0.4,
      0.8,
      "rgba(0,20,10,.5)",
    );
    const open = hole(x, 0);
    ctx.save();
    ctx.clip(open);
    ctx.drawImage(sheets.inside, 0, 0, W, H);
    ctx.shadowColor = "rgba(58,32,6,.75)";
    ctx.shadowBlur = 13;
    ctx.shadowOffsetY = 6;
    const outside = new Path2D();
    outside.rect(-60, -60, W + 120, H + 120);
    outside.addPath(open);
    ctx.fillStyle = "#000";
    ctx.fill(outside, "evenodd");
    ctx.restore();
  }
  ctx.restore();

  bow(ctx, x, ribbon, sheets.edge);

  for (const s of scraps) {
    ctx.save();
    ctx.globalAlpha = clamp((SCRAP_LIFE - s.age) / 0.3);
    ctx.translate(s.x, s.y);
    ctx.rotate(s.turn);
    // Turning over in the air narrows the scrap.
    ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(s.age * 9 + s.tone)));
    ctx.fillStyle = TONES[s.tone];
    ctx.beginPath();
    ctx.moveTo(-s.size, -s.size * 0.7);
    ctx.lineTo(s.size * 0.8, -s.size);
    ctx.lineTo(s.size * 1.2, s.size * 0.5);
    ctx.lineTo(-s.size * 0.5, s.size);
    ctx.fill();
    ctx.restore();
  }
}

/** Tears the paper once, out of sight. The browser prepares its graphics code the first time it meets
 * a new kind of drawing, which would otherwise hold up the first swipe. Once for the page is enough. */
let rehearsed = false;
function rehearse(ctx: Ctx, sheets: GiftSheets) {
  if (rehearsed) return;
  rehearsed = true;
  const hidden = document.createElement("canvas");
  hidden.width = ctx.canvas.width;
  hidden.height = ctx.canvas.height;
  const stage = hidden.getContext("2d");
  if (!stage) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const p of [0.01, 0.03, 0.3, 1]) {
    drawGift(stage, sheets, p, { sway: 0.2, puff: 1.03 }, [newScrap(bowX(p), 1)]);
    // Copying an empty corner makes the browser really carry each pose out: it skips what is cleared unseen.
    ctx.drawImage(hidden, 0, 0, 2, 2, 0, 0, 2, 2);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Sound (Web Audio, no files)                                         */
/* ------------------------------------------------------------------ */

// The tear is made of many tiny rips: fibres snapping one after another, closer together and
// brighter the faster the paper is pulled.

type Engine = {
  ctx: AudioContext;
  out: GainNode;
  noise: AudioBuffer;
  swish?: { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode };
};

let engine: Engine | null = null;
let lastRip = 0;
let carried = 0;

function buildOutput(ctx: AudioContext) {
  const out = ctx.createGain();
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -14;
  limit.ratio.value = 5;
  limit.attack.value = 0.002;
  limit.release.value = 0.12;
  out.connect(limit).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return { out, noise };
}

function rip(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, at: number, force: number) {
  const length = 0.01 + Math.random() * 0.026;
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const body = ctx.createBiquadFilter();
  body.type = "bandpass";
  body.frequency.value = 1500 + Math.random() * 2600 + force * 1700;
  body.Q.value = 0.7 + Math.random() * 0.9;
  const gain = ctx.createGain();
  const peak = (0.26 + force * 0.72) * (0.45 + Math.random() * 0.75);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(peak, at + 0.0016);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(body).connect(gain).connect(out);
  source.start(at, Math.random() * 0.9);
  source.stop(at + length + 0.01);
}

function bell(ctx: AudioContext, out: AudioNode, at: number, pitch: number, level: number) {
  // The partials of a small round bell: not whole multiples, so it shimmers.
  for (const [ratio, share, decay] of [
    [1, 1, 0.42],
    [1.52, 0.55, 0.3],
    [2.41, 0.38, 0.2],
    [3.16, 0.2, 0.12],
  ]) {
    const tone = ctx.createOscillator();
    tone.frequency.value = pitch * ratio;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level * share, at + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    tone.connect(gain).connect(out);
    tone.start(at);
    tone.stop(at + decay + 0.02);
  }
}

/** The bow lands: a soft knock of the box. */
function knock(ctx: AudioContext, out: AudioNode, at: number) {
  const thud = ctx.createOscillator();
  thud.frequency.setValueAtTime(190, at);
  thud.frequency.exponentialRampToValueAtTime(92, at + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(0.42, at + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
  thud.connect(gain).connect(out);
  thud.start(at);
  thud.stop(at + 0.13);
}

const giftSound = {
  /** Build the engine ahead of the press (on hover or focus): the first one on a page can take a fifth of a second. */
  warm() {
    if (engine || typeof AudioContext === "undefined") return;
    try {
      const ctx = new AudioContext();
      engine = { ctx, ...buildOutput(ctx) };
    } catch {
      // No sound on this device; the button works without it.
    }
  },

  /** Call from a press, release or key: browsers only start sound from one of those. */
  prepare(volume: number) {
    giftSound.warm();
    if (!engine) return;
    engine.out.gain.value = clamp(volume);
    if (engine.ctx.state !== "running") void engine.ctx.resume().catch(() => {});
  },

  /** Satin sliding over paper: follows the speed of the bow, 0 to 1. */
  slide(speed: number) {
    if (!engine || engine.ctx.state !== "running") return;
    const { ctx, out, noise } = engine;
    if (!engine.swish) {
      if (speed < 0.02) return;
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.5;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(out);
      source.start();
      engine.swish = { source, gain, filter };
    }
    engine.swish.gain.gain.setTargetAtTime(speed * 0.09, ctx.currentTime, 0.03);
    engine.swish.filter.frequency.setTargetAtTime(700 + speed * 1300, ctx.currentTime, 0.04);
  },

  /** The paper gives way over `distance` units at a speed of 0 to 1. */
  tear(distance: number, speed: number) {
    if (!engine || engine.ctx.state !== "running") return;
    const { ctx, out, noise } = engine;
    const now = ctx.currentTime;
    carried += distance;
    const step = 2.3;
    if (now - lastRip < 0.006) return;
    const count = Math.min(6, Math.floor(carried / step));
    if (!count) return;
    carried = Math.min(step, carried - count * step);
    lastRip = now;
    for (let i = 0; i < count; i++) rip(ctx, out, noise, now + (i / count) * 0.016 + Math.random() * 0.004, speed);
  },

  /** Nothing is moving: fade the satin out and let its source go. */
  rest() {
    if (!engine?.swish) return;
    const { source, gain } = engine.swish;
    engine.swish = undefined;
    gain.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.02);
    source.stop(engine.ctx.currentTime + 0.15);
  },

  knock() {
    if (engine) knock(engine.ctx, engine.out, engine.ctx.currentTime + 0.005);
  },

  /** The gift is yours: three shakes of a sleigh bell. */
  bells() {
    if (!engine) return;
    const at = engine.ctx.currentTime + 0.055;
    bell(engine.ctx, engine.out, at, 2349, 0.1);
    bell(engine.ctx, engine.out, at + 0.09, 2637, 0.085);
    bell(engine.ctx, engine.out, at + 0.21, 3136, 0.1);
  },
};

/* ------------------------------------------------------------------ */
/* Component                                                          */
/* ------------------------------------------------------------------ */

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribeReduced(callback: () => void) {
  const query = matchMedia(REDUCE);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
// Agrees between server and client: the server renders the still version.
function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => matchMedia(REDUCE).matches,
    () => true,
  );
}

const isRtl = (element: Element) => getComputedStyle(element).direction === "rtl";

const TRAVEL = bowX(1) - bowX(0);
/** Let go past this point and the bow finishes by itself. */
const COMMIT = 0.72;
/** Pointer travel in px that makes a press a drag, not a tap. */
const DRAG_SLOP = 4;
const FAILED_MS = 2400;

type Phase = "idle" | "opening" | "pending" | "open";
type Grab = { id: number; from: number; at: number; width: number; direction: 1 | -1 };

export type ChristmasGiftButtonProps = Omit<
  ComponentPropsWithRef<"button">,
  "children" | "type" | "className" | "action" | "aria-label"
> & {
  /** The words on the gift tag, also the button's accessible name. */
  label?: string;
  /** What is inside: the words the tear reveals. */
  gift?: string;
  /** Shown on the tag for a moment when the action rejects. */
  errorLabel?: string;
  /** Runs once the box is open. Reject to close the paper again. */
  action?: () => Promise<void> | void;
  /** Wrap the box again this many milliseconds after it opens. Leave unset to stay open. */
  resetAfter?: number;
  /** Tearing paper, satin and a small sleigh bell (Web Audio, no files). */
  sound?: boolean;
  /** Sound level, 0 to 1. */
  soundVolume?: number;
  /** Classes for the wrapper. Set the width here; the whole button scales with it. */
  className?: string;
};

export function ChristmasGiftButton({
  label = "Swipe to unwrap",
  gift = "$50 gift card",
  errorLabel = "Couldn't open it",
  action,
  resetAfter,
  sound = true,
  soundVolume = 0.5,
  className,
  disabled,
  onClick: userClick,
  onPointerDown: userPointerDown,
  onPointerMove: userPointerMove,
  onPointerUp: userPointerUp,
  onPointerCancel: userPointerCancel,
  onLostPointerCapture: userLostPointerCapture,
  onPointerEnter: userPointerEnter,
  onPointerLeave: userPointerLeave,
  onFocus: userFocus,
  style,
  ...rest
}: ChristmasGiftButtonProps) {
  const reduced = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const sheets = useRef<GiftSheets | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [failed, setFailed] = useState(false);
  const [dragging, setDragging] = useState(false);

  const progress = useRef(0);
  const grab = useRef<Grab | null>(null);
  const dragged = useRef(false);
  const committed = useRef(false);
  const hovered = useRef(false);
  const mounted = useRef(false);
  const glide = useRef<AnimationPlaybackControls | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const frame = useRef(0);
  // What the frame loop needs from the latest render. Going home by itself is silent.
  const live = useRef({ sound, reduced, silent: false });
  const world = useRef({
    time: 0,
    at: 0,
    speed: 0,
    sway: 0,
    swayV: 0,
    puff: 1,
    puffV: 0,
    torn: 0,
    owed: 0,
    scraps: [] as Scrap[],
  });

  useEffect(() => {
    live.current.sound = sound;
    live.current.reduced = reduced;
    if (!sound) giftSound.rest();
  }, [sound, reduced]);

  const paint = useCallback(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !sheets.current) return;
    const { sway, puff, scraps } = world.current;
    drawGift(ctx, sheets.current, progress.current, { sway, puff }, scraps);
  }, []);

  /** Runs only while something moves. */
  const wake = useCallback(() => {
    if (frame.current) return;
    world.current.time = performance.now();
    const tick = (now: number) => {
      const w = world.current;
      const still = live.current.reduced;
      const audible = live.current.sound && !live.current.silent;
      const dt = Math.min(0.034, Math.max(0.001, (now - w.time) / 1000));
      w.time = now;

      const moved = (progress.current - w.at) * TRAVEL;
      w.at = progress.current;
      w.speed += (moved / dt - w.speed) * Math.min(1, dt * 22);

      // Ribbon: two springs, integrated in small steps so they stay calm at any frame rate.
      const lean = still ? 0 : clamp(w.speed / 1100, -1, 1) * 0.58;
      const full = hovered.current && !committed.current && !still ? 1.035 : 1;
      for (let i = 0; i < 4; i++) {
        const h = dt / 4;
        w.swayV += ((lean - w.sway) * 210 - w.swayV * 13) * h;
        w.sway += w.swayV * h;
        w.puffV += ((full - w.puff) * 320 - w.puffV * 17) * h;
        w.puff += w.puffV * h;
      }

      // Only paper that has not been torn yet makes a sound and drops scraps.
      const fresh = (progress.current - w.torn) * TRAVEL;
      if (fresh > 0) {
        w.torn = progress.current;
        const pull = clamp(Math.abs(w.speed) / 1100);
        if (audible && !still) giftSound.tear(fresh, pull);
        if (!still) {
          w.owed += fresh;
          while (w.owed > 13) {
            w.owed -= 13;
            if (w.scraps.length < 26) w.scraps.push(newScrap(bowX(progress.current), pull));
          }
        }
      }
      if (audible && !still) giftSound.slide(clamp(Math.abs(w.speed) / 1300));
      w.scraps = moveScraps(w.scraps, dt);

      const resting =
        Math.abs(moved) < 0.01 &&
        Math.abs(w.speed) < 1 &&
        w.scraps.length === 0 &&
        Math.abs(w.sway) < 0.002 &&
        Math.abs(w.swayV) < 0.02 &&
        Math.abs(w.puff - full) < 0.001 &&
        Math.abs(w.puffV) < 0.01;
      if (resting) {
        frame.current = 0;
        w.speed = w.sway = w.swayV = w.puffV = 0;
        w.puff = full;
        giftSound.rest();
      } else {
        frame.current = requestAnimationFrame(tick);
      }
      paint();
    };
    frame.current = requestAnimationFrame(tick);
  }, [paint]);

  const tagText = failed ? errorLabel : label;
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let active = true;
    const dress = () => {
      sheets.current = makeSheets(tagText, gift, getComputedStyle(element).fontFamily, isRtl(element));
      paint();
    };
    dress();
    // Again once the page's font has loaded.
    void document.fonts.ready.then(() => {
      if (!active) return;
      dress();
      const ctx = element.getContext("2d");
      if (ctx && sheets.current) rehearse(ctx, sheets.current);
    });
    return () => {
      active = false;
    };
  }, [tagText, gift, paint]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      glide.current?.stop();
      window.clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      giftSound.rest();
    };
  }, []);

  function slideTo(value: number) {
    progress.current = value;
    world.current.torn = Math.min(world.current.torn, value);
  }

  /** The bow slides home and the paper closes behind it. */
  function goHome() {
    glide.current?.stop();
    if (live.current.reduced) {
      slideTo(0);
    } else if (progress.current > 0) {
      glide.current = animate(progress.current, 0, {
        type: "spring",
        stiffness: 240,
        damping: 28,
        restDelta: 0.001,
        onUpdate: (value) => {
          slideTo(Math.max(0, value));
          wake();
        },
        onComplete: () => {
          slideTo(0);
          wake();
        },
      });
    }
    wake();
  }

  function wrapAgain() {
    committed.current = false;
    live.current.silent = true;
    setPhase("idle");
    goHome();
  }

  async function settle() {
    setPhase("pending");
    try {
      await action?.();
    } catch {
      if (!mounted.current) return;
      setFailed(true);
      timer.current = window.setTimeout(() => setFailed(false), FAILED_MS);
      wrapAgain();
      return;
    }
    if (!mounted.current) return;
    if (live.current.sound) giftSound.bells();
    setPhase("open");
    if (resetAfter !== undefined) timer.current = window.setTimeout(wrapAgain, resetAfter);
  }

  function open() {
    if (committed.current) return;
    committed.current = true;
    live.current.silent = false;
    window.clearTimeout(timer.current);
    setFailed(false);
    setPhase("opening");
    glide.current?.stop();

    const arrive = () => {
      progress.current = 1;
      // The bow stops short against the end of the box.
      if (!live.current.reduced) world.current.puffV += 1.9;
      if (live.current.sound) giftSound.knock();
      wake();
      void settle();
    };
    if (live.current.reduced) {
      arrive();
      return;
    }
    const left = 1 - progress.current;
    glide.current = animate(progress.current, 1, {
      type: "tween",
      // From the start, the whole pull: slow enough to see the paper go.
      duration: 0.2 + left * 0.75,
      ease: left > 0.6 ? [0.5, 0.05, 0.2, 1] : [0.22, 0.75, 0.2, 1],
      // Waking on every step: the ease starts so gently that the loop could take it for rest.
      onUpdate: (value) => {
        progress.current = value;
        wake();
      },
      onComplete: arrive,
    });
    wake();
  }

  function warmSound() {
    if (sound && !disabled) giftSound.warm();
  }

  function prepareSound() {
    if (sound) giftSound.prepare(soundVolume);
  }

  function follow(event: PointerEvent<HTMLButtonElement>) {
    const held = grab.current;
    if (held?.id !== event.pointerId) return;
    const distance = (event.clientX - held.from) * held.direction;
    if (Math.abs(distance) > DRAG_SLOP) dragged.current = true;
    if (!dragged.current) return;
    const next = clamp(held.at + distance / (held.width * (TRAVEL / W)));
    // Pulled back by hand, the paper closes and can be torn again.
    if (next < progress.current) slideTo(next);
    else progress.current = next;
    wake();
  }

  function release(event: PointerEvent<HTMLButtonElement>, cancelled: boolean) {
    if (grab.current?.id !== event.pointerId) return;
    if (!cancelled) {
      prepareSound();
      follow(event);
    }
    grab.current = null;
    setDragging(false);
    if (!cancelled && dragged.current && progress.current >= COMMIT) open();
    else goHome();
  }

  const opened = phase === "open";
  const share = (value: number, of: number) => `${(value / of) * 100}%`;

  return (
    <div className={cn("relative w-[428px] max-w-full", className)}>
      <button
        {...rest}
        type="button"
        disabled={disabled}
        aria-label={opened ? gift : label}
        aria-disabled={disabled || phase !== "idle"}
        aria-busy={phase === "pending"}
        data-phase={phase}
        onClick={(event) => {
          userClick?.(event);
          // A tap, a key press or assistive tech unwraps it; the click that ends a drag does not.
          if (event.defaultPrevented || (event.detail !== 0 && dragged.current)) return;
          prepareSound();
          open();
        }}
        onPointerDown={(event) => {
          userPointerDown?.(event);
          if (event.defaultPrevented || disabled) return;
          if (event.button !== 0 || !event.isPrimary || committed.current || grab.current) return;
          prepareSound();
          glide.current?.stop();
          live.current.silent = false;
          dragged.current = false;
          grab.current = {
            id: event.pointerId,
            from: event.clientX,
            at: progress.current,
            width: event.currentTarget.getBoundingClientRect().width,
            direction: isRtl(event.currentTarget) ? -1 : 1,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={(event) => {
          userPointerMove?.(event);
          follow(event);
        }}
        onPointerUp={(event) => {
          userPointerUp?.(event);
          release(event, false);
        }}
        onPointerCancel={(event) => {
          userPointerCancel?.(event);
          release(event, true);
        }}
        onLostPointerCapture={(event) => {
          userLostPointerCapture?.(event);
          release(event, true);
        }}
        onPointerEnter={(event) => {
          userPointerEnter?.(event);
          if (event.pointerType !== "mouse" || disabled) return;
          hovered.current = true;
          warmSound();
          wake();
        }}
        onFocus={(event) => {
          userFocus?.(event);
          warmSound();
        }}
        onPointerLeave={(event) => {
          userPointerLeave?.(event);
          hovered.current = false;
          wake();
        }}
        className={cn(
          "relative block w-full touch-pan-y rounded-full select-none [-webkit-tap-highlight-color:transparent] disabled:cursor-default disabled:opacity-50",
          "focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#1c4a37] dark:focus-visible:outline-[#d9c48d]",
          phase !== "idle" ? "cursor-default" : dragging ? "cursor-grabbing" : "cursor-grab",
        )}
        style={{ ...style, aspectRatio: `${W} / ${H}` }}
      >
        {/* Larger than the button: its shadow, the bow's overhang and the falling scraps need room. */}
        <canvas
          ref={canvas}
          aria-hidden
          width={(W + PAD_X * 2) * SCALE}
          height={(H + PAD_TOP + PAD_BOTTOM) * SCALE}
          className="pointer-events-none absolute block max-w-none rtl:-scale-x-100"
          style={{
            left: share(-PAD_X, W),
            top: share(-PAD_TOP, H),
            width: share(W + PAD_X * 2, W),
            height: share(H + PAD_TOP + PAD_BOTTOM, H),
          }}
        />
      </button>
      <span className="sr-only" role="status">
        {failed ? errorLabel : opened ? gift : ""}
      </span>
    </div>
  );
}
