import { describe, it, expect } from "vitest";
import { isValidContainer, computeCheckDigit, detectType, normalizeRef } from "./index.js";

describe("isValidContainer", () => {
  it("accepts valid ISO 6346 container numbers", () => {
    expect(isValidContainer("MSCU1234566")).toBe(true); // check digit 6
    expect(isValidContainer("CSQU3054383")).toBe(true); // canonical ISO example
    expect(isValidContainer("APZU3788528")).toBe(true);
  });

  it("rejects wrong check digits", () => {
    expect(isValidContainer("MSCU1234567")).toBe(false);
    expect(isValidContainer("MSCU1234560")).toBe(false);
  });

  it("rejects malformed shapes", () => {
    expect(isValidContainer("MSC1234566")).toBe(false); // 3 letters
    expect(isValidContainer("MSCU123456")).toBe(false); // 6 digits
    expect(isValidContainer("MSCU12345678")).toBe(false); // 8 digits
    expect(isValidContainer("")).toBe(false);
  });

  it("is whitespace- and case-insensitive", () => {
    expect(isValidContainer(" mscu 1234566 ")).toBe(true);
  });
});

describe("computeCheckDigit", () => {
  it("computes the canonical check digit", () => {
    expect(computeCheckDigit("MSCU123456")).toBe(6);
    expect(computeCheckDigit("CSQU305438")).toBe(3);
  });
  it("returns null for malformed prefixes", () => {
    expect(computeCheckDigit("MSCU12345")).toBeNull();
    expect(computeCheckDigit("MS1U123456")).toBeNull();
  });
});

describe("detectType", () => {
  it("detects containers with validity", () => {
    expect(detectType("MSCU1234566")).toEqual({ type: "container", value: "MSCU1234566", valid: true });
    expect(detectType("MSCU1234567")).toEqual({ type: "container", value: "MSCU1234567", valid: false });
  });
  it("detects B/L and booking references", () => {
    expect(detectType("MAEU765432190").type).toBe("bl");
    expect(detectType("123456789012").type).toBe("booking");
  });
  it("handles empty input", () => {
    expect(detectType("   ").type).toBe("empty");
  });
});

describe("normalizeRef", () => {
  it("uppercases and strips whitespace", () => {
    expect(normalizeRef(" ab cd 12 ")).toBe("ABCD12");
  });
});
