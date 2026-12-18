import { isValidStrKey, VERSION } from "./strkey";

export type AddressKind = "account" | "federated" | "contract" | "muxed" | "invalid";

export interface ParsedAddress {
  kind: AddressKind;
  value: string;
}

const FEDERATED = /^[^*\s]+\*[a-z0-9.-]+\.[a-z]{2,}$/i;

export function parseAddress(input: string): ParsedAddress {
  const raw = input.trim();
  if (FEDERATED.test(raw)) return { kind: "federated", value: raw.toLowerCase() };
  const up = raw.toUpperCase();
  if (/^G[A-Z2-7]{55}$/.test(up) && isValidStrKey(up, VERSION.account)) return { kind: "account", value: up };
  if (/^C[A-Z2-7]{55}$/.test(up) && isValidStrKey(up, VERSION.contract)) return { kind: "contract", value: up };
  if (/^M[A-Z2-7]{68}$/.test(up) && isValidStrKey(up, VERSION.muxed)) return { kind: "muxed", value: up };
  return { kind: "invalid", value: raw };
}

export function shortAddress(id: string, size = 4): string {
  return id.length > size * 2 + 1 ? `${id.slice(0, size)}…${id.slice(-size)}` : id;
}
