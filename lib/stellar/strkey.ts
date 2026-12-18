// Minimal StrKey + ScVal helpers so we don't ship the full Stellar SDK for a few decodes.

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const VERSION = { account: 6 << 3, contract: 2 << 3, muxed: 12 << 3 } as const;

function crc16xmodem(bytes: Uint8Array): number {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(s: string): Uint8Array | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of s) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Uint8Array.from(out);
}

export function encodeStrKey(version: number, payload: Uint8Array): string {
  const data = new Uint8Array(1 + payload.length);
  data[0] = version;
  data.set(payload, 1);
  const crc = crc16xmodem(data);
  const full = new Uint8Array(data.length + 2);
  full.set(data);
  full[data.length] = crc & 0xff;
  full[data.length + 1] = crc >> 8;
  return base32Encode(full);
}

/** True when `s` decodes to the given version byte with a valid checksum. */
export function isValidStrKey(s: string, version: number): boolean {
  const bytes = base32Decode(s);
  if (!bytes || bytes.length < 3 || bytes[0] !== version) return false;
  const data = bytes.subarray(0, bytes.length - 2);
  const crc = crc16xmodem(data);
  return bytes[bytes.length - 2] === (crc & 0xff) && bytes[bytes.length - 1] === crc >> 8;
}

function b64ToBytes(b64: string): Uint8Array | null {
  try {
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

const readU32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;

const SCV_SYMBOL = 15;
const SCV_ADDRESS = 18;

/** Decode an XDR ScVal Address (as Horizon returns in invoke_host_function parameters) to G… or C…. */
export function decodeScvAddress(b64: string): string | null {
  const b = b64ToBytes(b64);
  if (!b || b.length < 8 || readU32(b, 0) !== SCV_ADDRESS) return null;
  const kind = readU32(b, 4);
  if (kind === 1 && b.length >= 40) return encodeStrKey(VERSION.contract, b.subarray(8, 40));
  if (kind === 0 && b.length >= 44 && readU32(b, 8) === 0) return encodeStrKey(VERSION.account, b.subarray(12, 44));
  return null;
}

/** Decode an XDR ScVal Symbol, e.g. a contract function name. */
export function decodeScvSymbol(b64: string): string | null {
  const b = b64ToBytes(b64);
  if (!b || b.length < 8 || readU32(b, 0) !== SCV_SYMBOL) return null;
  const len = readU32(b, 4);
  if (b.length < 8 + len) return null;
  return new TextDecoder().decode(b.subarray(8, 8 + len));
}
