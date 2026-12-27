/**
 * Canonical, frozen ordering for Hades 1 boon filters. The index of each entry
 * is its bit position in the compact `?f=` URL bitmask, so this order is
 * permanent: append new entries at the end only — never reorder or remove.
 */

export const H1_BOON_GODS = [
  "Aphrodite",
  "Ares",
  "Artemis",
  "Athena",
  "Chaos",
  "Demeter",
  "Dionysus",
  "Hermes",
  "Poseidon",
  "Zeus",
] as const;

export const H1_BOON_TYPES = [
  "Attack",
  "Blessing",
  "Call",
  "Cast",
  "Curse",
  "Dash",
  "Duo",
  "Legendary",
  "Other",
  "Special",
] as const;

function buildIndexMap(values: readonly string[]): ReadonlyMap<string, number> {
  return new Map(values.map((value, index) => [value, index]));
}

export const H1_GOD_TO_INDEX = buildIndexMap(H1_BOON_GODS);
export const H1_TYPE_TO_INDEX = buildIndexMap(H1_BOON_TYPES);
