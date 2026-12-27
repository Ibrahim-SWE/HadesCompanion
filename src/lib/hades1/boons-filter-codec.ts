import {
  H1_BOON_GODS,
  H1_BOON_TYPES,
  H1_GOD_TO_INDEX,
  H1_TYPE_TO_INDEX,
} from "./boons-filter-registry.ts";

/** Structured Hades 1 boon filters packed into the compact `?f=` bitmask. */
export type StructuredH1BoonFilters = {
  selectedGods: string[];
  selectedTypes: string[];
  coreFilter: boolean | null;
  duoFilter: boolean | null;
  legendaryFilter: boolean | null;
  castFilter: boolean | null;
  flareFilter: boolean | null;
};

/**
 * Bit layout (30 bits total):
 *   0–9    gods       (10)
 *   10–19  types      (10)
 *   20–29  tri-states (5 × 2 bits)
 */
const GODS_OFFSET = 0n;
const TYPES_OFFSET = 10n;
const TRISTATE_OFFSET = 20n;

/** Tri-state order — index drives the bit pair within the tri-state region. */
const TRI_STATE_KEYS = [
  "coreFilter",
  "duoFilter",
  "legendaryFilter",
  "castFilter",
  "flareFilter",
] as const satisfies readonly (keyof StructuredH1BoonFilters)[];

const TOTAL_BITS = TRISTATE_OFFSET + BigInt(TRI_STATE_KEYS.length * 2);
export const H1_FILTER_MASK_MAX = (1n << TOTAL_BITS) - 1n;

function triStateToBits(value: boolean | null): bigint {
  if (value === true) return 1n;
  if (value === false) return 2n;
  return 0n;
}

function triStateFromBits(bits: bigint): boolean | null {
  if (bits === 1n) return true;
  if (bits === 2n) return false;
  return null;
}

export function h1FilterMaskFromState(
  filters: StructuredH1BoonFilters,
): bigint {
  let mask = 0n;

  for (const god of filters.selectedGods) {
    const index = H1_GOD_TO_INDEX.get(god);
    if (index !== undefined) mask |= 1n << (GODS_OFFSET + BigInt(index));
  }

  for (const type of filters.selectedTypes) {
    const index = H1_TYPE_TO_INDEX.get(type);
    if (index !== undefined) mask |= 1n << (TYPES_OFFSET + BigInt(index));
  }

  TRI_STATE_KEYS.forEach((key, index) => {
    const bits = triStateToBits(filters[key]);
    mask |= bits << (TRISTATE_OFFSET + BigInt(index * 2));
  });

  return mask;
}

export function h1StateFromFilterMask(mask: bigint): StructuredH1BoonFilters {
  const selectedGods: string[] = [];
  H1_BOON_GODS.forEach((god, index) => {
    if (mask & (1n << (GODS_OFFSET + BigInt(index)))) selectedGods.push(god);
  });

  const selectedTypes: string[] = [];
  H1_BOON_TYPES.forEach((type, index) => {
    if (mask & (1n << (TYPES_OFFSET + BigInt(index)))) selectedTypes.push(type);
  });

  const triStates = {} as Record<
    (typeof TRI_STATE_KEYS)[number],
    boolean | null
  >;
  TRI_STATE_KEYS.forEach((key, index) => {
    const bits = (mask >> (TRISTATE_OFFSET + BigInt(index * 2))) & 3n;
    triStates[key] = triStateFromBits(bits);
  });

  return {
    selectedGods,
    selectedTypes,
    ...triStates,
  };
}

function base36ToBigInt(token: string): bigint {
  let result = 0n;
  for (const char of token) {
    result = result * 36n + BigInt(parseInt(char, 36));
  }
  return result;
}

/** Base36 bitmask — empty string when no structured filters are active. */
export function encodeH1FilterMask(filters: StructuredH1BoonFilters): string {
  const mask = h1FilterMaskFromState(filters);
  return mask === 0n ? "" : mask.toString(36);
}

export function decodeH1FilterMask(
  token: string,
): StructuredH1BoonFilters | null {
  const trimmed = token.trim().toLowerCase();
  if (!trimmed || !/^[0-9a-z]+$/.test(trimmed)) return null;

  const mask = base36ToBigInt(trimmed);
  if (mask > H1_FILTER_MASK_MAX) return null;

  return h1StateFromFilterMask(mask);
}
