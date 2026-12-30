import {
  BOON_ELEMENTS,
  BOON_GODS,
  BOON_TYPES,
  ELEMENT_TO_INDEX,
  GOD_TO_INDEX,
  TYPE_TO_INDEX,
} from "./boons-filter-registry.ts";
import {
  decodeMaskToken,
  encodeMaskToken,
  readMaskBits,
  readTriStateMaskBits,
  setMaskBits,
  setTriStateMaskBits,
} from "./boons-filter-shared.ts";

/** Structured boon filters that pack into the compact `?f=` bitmask (no search). */
export type StructuredBoonFilters = {
  selectedGods: string[];
  selectedTypes: string[];
  selectedElements: (string | null)[];
  coreFilter: boolean | null;
  olympDmgFilter: boolean | null;
  duoFilter: boolean | null;
  legendaryFilter: boolean | null;
  infusionFilter: boolean | null;
};

/**
 * Bit layout (42 bits total):
 *   0–20   gods       (21)
 *   21–25  types      (5)
 *   26–31  elements   (6, index 5 = "None" → null)
 *   32–41  tri-states (5 × 2 bits)
 */
const GODS_OFFSET = 0n;
const TYPES_OFFSET = 21n;
const ELEMENTS_OFFSET = 26n;
const TRISTATE_OFFSET = 32n;

/** Tri-state order — index drives the bit pair within the tri-state region. */
const TRI_STATE_KEYS = [
  "coreFilter",
  "olympDmgFilter",
  "duoFilter",
  "legendaryFilter",
  "infusionFilter",
] as const satisfies readonly (keyof StructuredBoonFilters)[];

const TOTAL_BITS = TRISTATE_OFFSET + BigInt(TRI_STATE_KEYS.length * 2);
export const FILTER_MASK_MAX = (1n << TOTAL_BITS) - 1n;

export function filterMaskFromState(filters: StructuredBoonFilters): bigint {
  let mask = 0n;
  mask = setMaskBits(mask, GODS_OFFSET, filters.selectedGods, GOD_TO_INDEX);
  mask = setMaskBits(mask, TYPES_OFFSET, filters.selectedTypes, TYPE_TO_INDEX);
  mask = setMaskBits(
    mask,
    ELEMENTS_OFFSET,
    filters.selectedElements.map((element) => element ?? "None"),
    ELEMENT_TO_INDEX,
  );
  return setTriStateMaskBits(mask, TRISTATE_OFFSET, TRI_STATE_KEYS, filters);
}

export function stateFromFilterMask(mask: bigint): StructuredBoonFilters {
  return {
    selectedGods: readMaskBits(mask, GODS_OFFSET, BOON_GODS),
    selectedTypes: readMaskBits(mask, TYPES_OFFSET, BOON_TYPES),
    selectedElements: readMaskBits(mask, ELEMENTS_OFFSET, BOON_ELEMENTS).map(
      (element) => (element === "None" ? null : element),
    ),
    ...readTriStateMaskBits(mask, TRISTATE_OFFSET, TRI_STATE_KEYS),
  };
}

/** Base36 bitmask — empty string when no structured filters are active. */
export function encodeFilterMask(filters: StructuredBoonFilters): string {
  return encodeMaskToken(filterMaskFromState(filters));
}

export function decodeFilterMask(token: string): StructuredBoonFilters | null {
  const mask = decodeMaskToken(token, FILTER_MASK_MAX);
  return mask === null ? null : stateFromFilterMask(mask);
}
