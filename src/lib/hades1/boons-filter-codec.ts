import {
  H1_BOON_GODS,
  H1_BOON_TYPES,
  H1_GOD_TO_INDEX,
  H1_TYPE_TO_INDEX,
} from "./boons-filter-registry.ts";
import {
  decodeMaskToken,
  encodeMaskToken,
  readMaskBits,
  readTriStateMaskBits,
  setMaskBits,
  setTriStateMaskBits,
} from "../boons-filter-shared.ts";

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

export function h1FilterMaskFromState(
  filters: StructuredH1BoonFilters,
): bigint {
  let mask = 0n;
  mask = setMaskBits(mask, GODS_OFFSET, filters.selectedGods, H1_GOD_TO_INDEX);
  mask = setMaskBits(
    mask,
    TYPES_OFFSET,
    filters.selectedTypes,
    H1_TYPE_TO_INDEX,
  );
  return setTriStateMaskBits(mask, TRISTATE_OFFSET, TRI_STATE_KEYS, filters);
}

export function h1StateFromFilterMask(mask: bigint): StructuredH1BoonFilters {
  return {
    selectedGods: readMaskBits(mask, GODS_OFFSET, H1_BOON_GODS),
    selectedTypes: readMaskBits(mask, TYPES_OFFSET, H1_BOON_TYPES),
    ...readTriStateMaskBits(mask, TRISTATE_OFFSET, TRI_STATE_KEYS),
  };
}

/** Base36 bitmask — empty string when no structured filters are active. */
export function encodeH1FilterMask(filters: StructuredH1BoonFilters): string {
  return encodeMaskToken(h1FilterMaskFromState(filters));
}

export function decodeH1FilterMask(
  token: string,
): StructuredH1BoonFilters | null {
  const mask = decodeMaskToken(token, H1_FILTER_MASK_MAX);
  return mask === null ? null : h1StateFromFilterMask(mask);
}
