/**
 * @apex/iso6346
 * Shared ISO 6346 container check-digit validation and tracking-reference
 * type detection. Runs identically on the client (pre-flight UX) and the
 * server (authoritative gate before any paid provider call).
 */

/** Reference classifications the tracker understands. */
export type RefType = "empty" | "container" | "bl" | "booking" | "unknown";

export interface RefDetection {
  type: RefType;
  /** Normalized (uppercased, whitespace-stripped) value. */
  value: string;
  /** Only meaningful when type === "container": check-digit result. */
  valid?: boolean;
}

/**
 * ISO 6346 letter values: A=10, incrementing, skipping every multiple of 11
 * (11, 22, 33). Frozen lookup table built once.
 */
const LETTER_VALUES: Readonly<Record<string, number>> = (() => {
  const map: Record<string, number> = {};
  let v = 10;
  for (let i = 0; i < 26; i++) {
    if (v % 11 === 0) v++; // skip 11, 22, 33
    map[String.fromCharCode(65 + i)] = v;
    v++;
  }
  return Object.freeze(map);
})();

/** Normalize a raw reference: uppercase, strip all whitespace. */
export function normalizeRef(raw: string): string {
  return (raw ?? "").toUpperCase().replace(/\s+/g, "");
}

const CONTAINER_RE = /^[A-Z]{4}\d{7}$/;

/**
 * Validate an ISO 6346 container number (4 letters + 6 digits + 1 check digit).
 * Returns false for anything not matching the canonical 11-char shape.
 */
export function isValidContainer(raw: string): boolean {
  const s = normalizeRef(raw);
  if (!CONTAINER_RE.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = s[i]!;
    const val = /[A-Z]/.test(ch) ? LETTER_VALUES[ch]! : Number(ch);
    sum += val * 2 ** i;
  }
  let check = sum % 11;
  if (check === 10) check = 0;
  return check === Number(s[10]);
}

/**
 * Compute the correct ISO 6346 check digit for the first 10 characters
 * (4 letters + 6 digits). Useful for tests, fixtures, and input assistance.
 * Returns null if the prefix is malformed.
 */
export function computeCheckDigit(prefix10: string): number | null {
  const s = normalizeRef(prefix10);
  if (!/^[A-Z]{4}\d{6}$/.test(s)) return null;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = s[i]!;
    const val = /[A-Z]/.test(ch) ? LETTER_VALUES[ch]! : Number(ch);
    sum += val * 2 ** i;
  }
  const check = sum % 11;
  return check === 10 ? 0 : check;
}

/**
 * Auto-detect the type of a tracking reference. Container detection is exact
 * (with check-digit validation); B/L and booking heuristics are intentionally
 * loose because formats vary by carrier.
 */
export function detectType(raw: string): RefDetection {
  const s = normalizeRef(raw);
  if (s.length === 0) return { type: "empty", value: s };
  if (CONTAINER_RE.test(s)) return { type: "container", value: s, valid: isValidContainer(s) };
  // B/L refs typically start with a carrier SCAC-like prefix then alphanumerics.
  if (/^[A-Z]{2,4}[A-Z0-9]{4,14}$/.test(s)) return { type: "bl", value: s };
  if (/^[A-Z0-9]{6,17}$/.test(s)) return { type: "booking", value: s };
  return { type: "unknown", value: s };
}
