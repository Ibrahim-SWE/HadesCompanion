const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const DECODE_MAP = new Map<string, number>(
  [...ALPHABET].map((ch, i) => [ch, i]),
);

/** Number of bits needed to represent integers in 0..max (inclusive). */
export function bitsForMax(max: number): number {
  if (max <= 0) return 0;
  return 32 - Math.clz32(max);
}

export class BitWriter {
  private bytes: number[] = [];
  private acc = 0;
  private accBits = 0;

  write(value: number, width: number): void {
    if (width === 0) return;
    let remaining = width;
    while (remaining > 0) {
      const take = Math.min(remaining, 8 - this.accBits);
      const shift = remaining - take;
      const chunk = (value >>> shift) & ((1 << take) - 1);
      this.acc = (this.acc << take) | chunk;
      this.accBits += take;
      remaining -= take;
      if (this.accBits === 8) {
        this.bytes.push(this.acc);
        this.acc = 0;
        this.accBits = 0;
      }
    }
  }

  get bitLength(): number {
    return this.bytes.length * 8 + this.accBits;
  }

  toBytes(): Uint8Array {
    if (this.accBits === 0) return Uint8Array.from(this.bytes);
    return Uint8Array.from([...this.bytes, this.acc << (8 - this.accBits)]);
  }
}

export class BitReader {
  private byteIndex = 0;
  private bitIndex = 0;

  constructor(private readonly bytes: Uint8Array) {}

  get bitsLeft(): number {
    return (this.bytes.length - this.byteIndex) * 8 - this.bitIndex;
  }

  read(width: number): number | null {
    if (width === 0) return 0;
    if (this.bitsLeft < width) return null;
    let out = 0;
    let remaining = width;
    while (remaining > 0) {
      const take = Math.min(remaining, 8 - this.bitIndex);
      const shift = 8 - this.bitIndex - take;
      const chunk = (this.bytes[this.byteIndex] >>> shift) & ((1 << take) - 1);
      out = (out << take) | chunk;
      this.bitIndex += take;
      remaining -= take;
      if (this.bitIndex === 8) {
        this.byteIndex++;
        this.bitIndex = 0;
      }
    }
    return out;
  }
}

/** 6-bit FNV-1a checksum folded to 0..63 to reject typos and truncation. */
function checksum6(bytes: Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h ^ (h >>> 6) ^ (h >>> 12) ^ (h >>> 18) ^ (h >>> 24)) & 0x3f;
}

/**
 * Seals payload bits into minimal URL-safe base64url (no padding):
 *   [payload bits][0..5 zero pad bits to 6-bit boundary][6-bit checksum char]
 */
export function sealToken(writer: BitWriter): string {
  const payload = writer.toBytes();
  const rem = writer.bitLength % 6;
  const pad = rem === 0 ? 0 : 6 - rem;
  const sum = checksum6(Uint8Array.from([pad, ...payload]));

  const reader = new BitReader(payload);
  const chars: string[] = [];
  let left = writer.bitLength;
  while (left > 0) {
    const take = Math.min(6, left);
    const chunk = reader.read(take)!;
    chars.push(ALPHABET[take === 6 ? chunk : chunk << (6 - take)]);
    left -= take;
  }
  chars.push(ALPHABET[sum]);
  return chars.join("");
}

/**
 * Opens a sealed base64url token and returns a reader plus `verify()`, which
 * confirms strict zero padding (0..5 bits) and the trailing 6-bit checksum.
 */
export function openCheckedToken(token: string): {
  reader: BitReader;
  verify: () => boolean;
} | null {
  if (!token || token.length < 2 || token.length > 256) return null;
  const vals: number[] = [];
  for (let i = 0; i < token.length; i++) {
    const val = DECODE_MAP.get(token[i]);
    if (val === undefined) return null;
    vals.push(val);
  }
  const expectedSum = vals.pop()!;
  const bw = new BitWriter();
  for (const val of vals) bw.write(val, 6);
  const payloadBytes = bw.toBytes();
  const payloadTotalBits = bw.bitLength;
  const bytePad = payloadBytes.length * 8 - payloadTotalBits;
  const reader = new BitReader(payloadBytes);

  return {
    reader,
    verify: () => {
      const rem = reader.bitsLeft - bytePad;
      if (rem < 0 || rem > 5) return false;
      if (rem > 0 && reader.read(rem) !== 0) return false;
      const bitsRead = payloadTotalBits - rem;
      const byteCount = Math.ceil(bitsRead / 8);
      const exactBytes = payloadBytes.slice(0, byteCount);
      const rem8 = bitsRead % 8;
      if (rem8 !== 0) {
        exactBytes[exactBytes.length - 1] &= 0xff << (8 - rem8);
      }
      return checksum6(Uint8Array.from([rem, ...exactBytes])) === expectedSum;
    },
  };
}
