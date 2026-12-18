import { describe, expect, it } from "vitest";
import { parseAddress, shortAddress } from "./address";
import { decodeScvAddress, decodeScvSymbol, encodeStrKey, isValidStrKey, VERSION } from "./strkey";

const G = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
const C = "CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA";

describe("parseAddress", () => {
  it("accepts a valid account, trimmed and upper-cased", () => {
    expect(parseAddress(`  ${G.toLowerCase()} `)).toEqual({ kind: "account", value: G });
  });
  it("rejects an account with a bad checksum", () => {
    expect(parseAddress(G.slice(0, -1) + "A").kind).toBe("invalid");
  });
  it("recognises federated, contract, muxed and junk", () => {
    expect(parseAddress("Bob*LOBSTR.co")).toEqual({ kind: "federated", value: "bob*lobstr.co" });
    expect(parseAddress(C).kind).toBe("contract");
    expect(parseAddress(encodeStrKey(VERSION.muxed, new Uint8Array(40).fill(7))).kind).toBe("muxed");
    expect(parseAddress("hello").kind).toBe("invalid");
  });
  it("shortens", () => {
    expect(shortAddress(G)).toBe("GA5Z…KZVN");
  });
});

describe("ScVal decoding", () => {
  it("decodes a symbol", () => {
    expect(decodeScvSymbol("AAAADwAAAAh0cmFuc2Zlcg==")).toBe("transfer");
  });
  it("decodes a contract address to a valid C strkey", () => {
    const c = decodeScvAddress("AAAAEgAAAAGt785ZruUpaPdgYdSUwlJbdWWfpClqZfSZ7ynlZHfklg==");
    expect(c).toMatch(/^C[A-Z2-7]{55}$/);
    expect(isValidStrKey(c!, VERSION.contract)).toBe(true);
  });
  it("decodes an account address to a valid G strkey", () => {
    const g = decodeScvAddress("AAAAEgAAAAAAAAAAMpJpnJ4YEe7vH545PtvhGglH+Y7pOu7DXI4Y0nCaXk8=");
    expect(g).toMatch(/^G[A-Z2-7]{55}$/);
    expect(isValidStrKey(g!, VERSION.account)).toBe(true);
  });
  it("returns null for other ScVal types", () => {
    expect(decodeScvAddress("AAAADwAAAAh0cmFuc2Zlcg==")).toBeNull();
  });
});
