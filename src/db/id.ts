const UUID_V7_RANDOM_BYTES = 10;

/** Generate an RFC 9562 UUIDv7 using the Workers Web Crypto API. */
export function createUuidV7(now = Date.now()): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes.subarray(0, UUID_V7_RANDOM_BYTES));

  const timestamp = BigInt(Math.trunc(now));
  for (let i = 5; i >= 0; i -= 1) {
    bytes[i] = Number((timestamp >> BigInt((5 - i) * 8)) & 0xffn);
  }

  // Version 7 and RFC 4122 variant bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

/** Better Auth stores IDs as text; retain the UUIDv7 format. */
export function createAuthId(): string {
  return createUuidV7();
}
