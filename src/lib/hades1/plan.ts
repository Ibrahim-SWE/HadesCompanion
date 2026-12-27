import { boons, weapons, hammers, mirror, pact, gifts } from "./catalog.ts";
import {
  BitReader,
  BitWriter,
  bitsForMax,
  openCheckedToken,
  sealToken,
} from "./plan-codec.ts";

export const CORE_SLOTS = new Set([
  "Attack",
  "Special",
  "Cast",
  "Dash",
  "Call",
]);

export const defaults = {
  weapon: "",
  aspect: "",
  level: 1,
  keepsake: "",
  companion: "",
  boons: [] as string[],
  hammers: [] as string[],
  green: [] as number[],
  ranks: {} as Record<string, number>,
};
export type Plan = typeof defaults;
export const fresh = (): Plan => structuredClone(defaults);

export function compatible(h: (typeof hammers)[number], aspect: string) {
  return (
    (!aspect && !h.requires.length) ||
    Boolean(
      aspect &&
      (!h.requires.length || h.requires.includes(aspect)) &&
      !h.excludes.includes(aspect),
    )
  );
}

export function activeMirrorTalents(plan: Pick<Plan, "green" | "ranks">) {
  const lockedRows = 3 * (plan.ranks["routine-inspection"] ?? 0);
  return mirror.filter(
    (t) =>
      t.side === Number(plan.green.includes(t.row)) && t.row <= 12 - lockedRows,
  );
}

// The offer check uses the first (red) side for rows disabled by Routine
// Inspection, while the player receives no benefits from either talent.
function mirrorForBoonOffers(plan: Plan) {
  const lastActive = 12 - 3 * (plan.ranks["routine-inspection"] ?? 0);
  return mirror.filter(
    (t) => t.side === Number(t.row <= lastActive && plan.green.includes(t.row)),
  );
}

type Equipment = Pick<Plan, "weapon" | "aspect" | "keepsake">;
type Boon = (typeof boons)[number];

function incompatibleItem(boon: Boon, equipment: Equipment) {
  const { weapon, aspect, keepsake } = equipment;
  const label = `Aspect of ${aspect}`;
  if (aspect && boon.excludes.includes(label)) return label;
  // Goals can be added before choosing a weapon. Once chosen, it must
  // have an aspect that can satisfy every aspect-only requirement.
  if (weapon) {
    const arm = weapons.find((w) => w.id === weapon);
    for (const { options } of boon.needs) {
      if (!options.every((o) => o.startsWith("Aspect of "))) continue;
      if (
        aspect
          ? !options.includes(label)
          : !arm?.aspects.some((a) => options.includes(`Aspect of ${a.name}`))
      ) {
        return aspect ? label : arm?.name;
      }
    }
  }
  const gift = gifts.find((g) => g.id === keepsake);
  if (gift && boon.excludes.includes(gift.name)) return gift.name;
}

export function equipmentConflict(plan: Plan, change: Partial<Equipment>) {
  const next = { ...plan, ...change };
  return boons.find(
    (b) => plan.boons.includes(b.id) && incompatibleItem(b, next),
  )?.name;
}

function incompatibleBoon(boon: Boon, selected: Boon[]) {
  return selected.find(
    (other) =>
      other.id !== boon.id &&
      (other.excludes.includes(boon.name) ||
        boon.excludes.includes(other.name) ||
        (CORE_SLOTS.has(boon.kind) && boon.kind === other.kind)),
  );
}

export function boonConflict(boon: Boon, plan: Plan): string | null {
  const selected = boons.filter((x) => plan.boons.includes(x.id));
  return (
    incompatibleBoon(boon, selected)?.name ??
    incompatibleItem(boon, plan) ??
    mirrorForBoonOffers(plan).find((t) => boon.excludes.includes(t.name))
      ?.name ??
    null
  );
}

export function plannedRequirements(plan: Plan) {
  const names = new Set(
    boons.filter((b) => plan.boons.includes(b.id)).map((b) => b.name),
  );
  if (plan.aspect) names.add(`Aspect of ${plan.aspect}`);
  const gift = gifts.find((g) => g.id === plan.keepsake);
  if (gift) names.add(gift.name);
  for (const talent of mirrorForBoonOffers(plan)) names.add(talent.name);
  return names;
}

export function missingRequirements(boon: Boon, planned: Set<string>) {
  return boon.needs.flatMap(({ options, count }) => {
    const choices = options.filter((name) => !planned.has(name));
    const remaining = count - (options.length - choices.length);
    return remaining > 0 ? [{ remaining, choices }] : [];
  });
}

export function cost(
  items: { id: string; costs: number[] }[],
  ranks: Plan["ranks"],
) {
  return items.reduce(
    (sum, item) =>
      sum + item.costs.slice(0, ranks[item.id] ?? 0).reduce((a, b) => a + b, 0),
    0,
  );
}

export const presets: Record<number, Record<string, number>> = {
  8: { "extreme-measures": 2, "tight-deadline": 2, "middle-management": 1 },
  16: {
    "extreme-measures": 3,
    "tight-deadline": 2,
    "middle-management": 1,
    "benefits-package": 1,
    "forced-overtime": 1,
  },
  32: {
    "extreme-measures": 3,
    "tight-deadline": 3,
    "middle-management": 1,
    "benefits-package": 2,
    "forced-overtime": 2,
    "underworld-customs": 1,
    "hard-labor": 2,
    "lasting-consequences": 2,
    "damage-control": 1,
  },
};

const keepsakeList = gifts.filter((g) => !g.companion);
const companionList = gifts.filter((g) => g.companion);
const weaponIndexMap = new Map(weapons.map((w, i) => [w.id, i]));
const keepsakeIndexMap = new Map(keepsakeList.map((g, i) => [g.id, i]));
const companionIndexMap = new Map(companionList.map((g, i) => [g.id, i]));
const boonIndexMap = new Map(boons.map((b, i) => [b.id, i]));
const mirrorIndexMap = new Map(mirror.map((m, i) => [m.id, i]));
const pactIndexMap = new Map(pact.map((p, i) => [p.id, i]));
const hammersByWeapon = new Map(
  weapons.map((w) => [w.id, hammers.filter((h) => h.weapon === w.id)]),
);
const presetEntries = [presets[8], presets[16], presets[32]];

const WEAPON_BITS = bitsForMax(weapons.length - 1);
const KEEPSAKE_BITS = bitsForMax(keepsakeList.length - 1);
const COMPANION_BITS = bitsForMax(companionList.length - 1);
const BOON_INDEX_BITS = bitsForMax(boons.length - 1);
const MIRROR_INDEX_BITS = bitsForMax(mirror.length - 1);
const PACT_INDEX_BITS = bitsForMax(pact.length - 1);
const GREEN_ROWS = 12;

function ranksMatchPreset(
  entries: [number, number][],
  preset: Record<string, number>,
): boolean {
  const presetEntriesList = Object.entries(preset);
  if (entries.length !== presetEntriesList.length) return false;
  return presetEntriesList.every(([id, level]) => {
    const idx = pactIndexMap.get(id);
    return (
      idx !== undefined && entries.some(([i, l]) => i === idx && l === level)
    );
  });
}

function writeSparseOrMaskRanks(
  bw: BitWriter,
  items: { costs: number[] }[],
  entries: [number, number][],
  indexBits: number,
): void {
  const sparseBits =
    1 +
    indexBits +
    entries.reduce(
      (sum, [idx]) => sum + indexBits + bitsForMax(items[idx].costs.length - 1),
      0,
    );
  const maskBits =
    1 +
    items.length +
    entries.reduce(
      (sum, [idx]) => sum + bitsForMax(items[idx].costs.length - 1),
      0,
    );

  if (sparseBits <= maskBits) {
    bw.write(0, 1);
    bw.write(entries.length - 1, indexBits);
    for (const [idx, level] of entries) {
      bw.write(idx, indexBits);
      bw.write(level - 1, bitsForMax(items[idx].costs.length - 1));
    }
  } else {
    bw.write(1, 1);
    const rankByIdx = new Map(entries);
    for (let idx = 0; idx < items.length; idx++) {
      bw.write(rankByIdx.has(idx) ? 1 : 0, 1);
    }
    for (let idx = 0; idx < items.length; idx++) {
      const level = rankByIdx.get(idx);
      if (level !== undefined) {
        bw.write(level - 1, bitsForMax(items[idx].costs.length - 1));
      }
    }
  }
}

function readSparseOrMaskRanks(
  br: BitReader,
  items: { id: string; costs: number[] }[],
  indexBits: number,
  outRanks: Record<string, number>,
): boolean {
  const mode = br.read(1);
  if (mode === null) return false;
  if (mode === 0) {
    const countRaw = br.read(indexBits);
    if (countRaw === null) return false;
    const count = countRaw + 1;
    let prev = -1;
    for (let i = 0; i < count; i++) {
      const idx = br.read(indexBits);
      if (idx === null || idx <= prev || idx >= items.length) return false;
      prev = idx;
      const item = items[idx];
      const levelRaw = br.read(bitsForMax(item.costs.length - 1));
      if (levelRaw === null) return false;
      const level = levelRaw + 1;
      if (level < 1 || level > item.costs.length) return false;
      outRanks[item.id] = level;
    }
    return true;
  }
  const active: number[] = [];
  for (let idx = 0; idx < items.length; idx++) {
    const bit = br.read(1);
    if (bit === null) return false;
    if (bit === 1) active.push(idx);
  }
  if (active.length === 0) return false;
  for (const idx of active) {
    const item = items[idx];
    const levelRaw = br.read(bitsForMax(item.costs.length - 1));
    if (levelRaw === null) return false;
    const level = levelRaw + 1;
    if (level < 1 || level > item.costs.length) return false;
    outRanks[item.id] = level;
  }
  return true;
}

/**
 * Encodes a Hades 1 plan into an ultra-compact, checksummed base64url token
 * with adaptive sparse/bitmask modes, exact per-field bit widths, and built-in
 * Heat preset compression. Returns "!" if the input fails structural checks.
 */
export function encode(plan: Plan): string {
  const bw = new BitWriter();

  // Weapon + Aspect + Rank
  if (!plan.weapon) {
    if (plan.aspect || plan.level !== 1) return "!";
    bw.write(0, 1);
  } else {
    const wIdx = weaponIndexMap.get(plan.weapon);
    if (wIdx === undefined) return "!";
    const weapon = weapons[wIdx];
    const aspectBits = bitsForMax(weapon.aspects.length);
    bw.write(1, 1);
    bw.write(wIdx, WEAPON_BITS);
    if (!plan.aspect) {
      if (plan.level !== 1) return "!";
      bw.write(weapon.aspects.length, aspectBits);
    } else {
      const aIdx = weapon.aspects.findIndex((a) => a.name === plan.aspect);
      if (aIdx === -1) return "!";
      const aspect = weapon.aspects[aIdx];
      if (
        !Number.isInteger(plan.level) ||
        plan.level < 1 ||
        plan.level > aspect.costs.length
      ) {
        return "!";
      }
      bw.write(aIdx, aspectBits);
      bw.write(plan.level - 1, bitsForMax(aspect.costs.length - 1));
    }
  }

  // Keepsake
  if (!plan.keepsake) {
    bw.write(0, 1);
  } else {
    const kIdx = keepsakeIndexMap.get(plan.keepsake);
    if (kIdx === undefined) return "!";
    bw.write(1, 1);
    bw.write(kIdx, KEEPSAKE_BITS);
  }

  // Companion
  if (!plan.companion) {
    bw.write(0, 1);
  } else {
    const cIdx = companionIndexMap.get(plan.companion);
    if (cIdx === undefined) return "!";
    bw.write(1, 1);
    bw.write(cIdx, COMPANION_BITS);
  }

  // Green Mirror rows (12-bit mask)
  if (!plan.green.length) {
    bw.write(0, 1);
  } else {
    if (new Set(plan.green).size !== plan.green.length) return "!";
    let greenMask = 0;
    for (const row of plan.green) {
      if (!Number.isInteger(row) || row < 1 || row > GREEN_ROWS) return "!";
      greenMask |= 1 << (row - 1);
    }
    bw.write(1, 1);
    bw.write(greenMask, GREEN_ROWS);
  }

  // Validate rank keys & split into Mirror / Pact entries
  const mirrorEntries: [number, number][] = [];
  const pactEntries: [number, number][] = [];
  for (const [id, level] of Object.entries(plan.ranks)) {
    const mIdx = mirrorIndexMap.get(id);
    if (mIdx !== undefined) {
      if (
        !Number.isInteger(level) ||
        level < 0 ||
        level > mirror[mIdx].costs.length
      ) {
        return "!";
      }
      if (level > 0) mirrorEntries.push([mIdx, level]);
      continue;
    }
    const pIdx = pactIndexMap.get(id);
    if (pIdx !== undefined) {
      if (
        !Number.isInteger(level) ||
        level < 0 ||
        level > pact[pIdx].costs.length
      ) {
        return "!";
      }
      if (level > 0) pactEntries.push([pIdx, level]);
      continue;
    }
    return "!";
  }
  mirrorEntries.sort((a, b) => a[0] - b[0]);
  pactEntries.sort((a, b) => a[0] - b[0]);

  // Mirror ranks
  if (!mirrorEntries.length) {
    bw.write(0, 1);
  } else {
    bw.write(1, 1);
    writeSparseOrMaskRanks(bw, mirror, mirrorEntries, MIRROR_INDEX_BITS);
  }

  // Pact ranks (00 empty, 01 preset, 10 sparse, 11 mask)
  if (!pactEntries.length) {
    bw.write(0, 2);
  } else {
    const presetIdx = presetEntries.findIndex((p) =>
      ranksMatchPreset(pactEntries, p),
    );
    if (presetIdx !== -1) {
      bw.write(1, 2);
      bw.write(presetIdx, 2);
    } else {
      const sparseBits =
        PACT_INDEX_BITS +
        pactEntries.reduce(
          (sum, [idx]) =>
            sum + PACT_INDEX_BITS + bitsForMax(pact[idx].costs.length - 1),
          0,
        );
      const maskBits =
        pact.length +
        pactEntries.reduce(
          (sum, [idx]) => sum + bitsForMax(pact[idx].costs.length - 1),
          0,
        );
      if (sparseBits <= maskBits) {
        bw.write(2, 2);
        bw.write(pactEntries.length - 1, PACT_INDEX_BITS);
        for (const [idx, level] of pactEntries) {
          bw.write(idx, PACT_INDEX_BITS);
          bw.write(level - 1, bitsForMax(pact[idx].costs.length - 1));
        }
      } else {
        bw.write(3, 2);
        const rankByIdx = new Map(pactEntries);
        for (let idx = 0; idx < pact.length; idx++) {
          bw.write(rankByIdx.has(idx) ? 1 : 0, 1);
        }
        for (let idx = 0; idx < pact.length; idx++) {
          const level = rankByIdx.get(idx);
          if (level !== undefined) {
            bw.write(level - 1, bitsForMax(pact[idx].costs.length - 1));
          }
        }
      }
    }
  }

  // Boons (adaptive sparse index list vs 190-bit presence mask)
  if (!plan.boons.length) {
    bw.write(0, 1);
  } else {
    if (new Set(plan.boons).size !== plan.boons.length) return "!";
    const indices: number[] = [];
    for (const id of plan.boons) {
      const idx = boonIndexMap.get(id);
      if (idx === undefined) return "!";
      indices.push(idx);
    }
    indices.sort((a, b) => a - b);
    bw.write(1, 1);
    const sparseBits = 1 + BOON_INDEX_BITS + indices.length * BOON_INDEX_BITS;
    const maskBits = 1 + boons.length;
    if (sparseBits <= maskBits) {
      bw.write(0, 1);
      bw.write(indices.length - 1, BOON_INDEX_BITS);
      for (const idx of indices) bw.write(idx, BOON_INDEX_BITS);
    } else {
      bw.write(1, 1);
      const set = new Set(indices);
      for (let i = 0; i < boons.length; i++) bw.write(set.has(i) ? 1 : 0, 1);
    }
  }

  // Hammers (weapon-local indices — only ~4 bits each!)
  if (!plan.hammers.length) {
    bw.write(0, 1);
  } else {
    if (!plan.weapon || new Set(plan.hammers).size !== plan.hammers.length) {
      return "!";
    }
    const weaponHammers = hammersByWeapon.get(plan.weapon);
    if (!weaponHammers || !weaponHammers.length) return "!";
    const indices: number[] = [];
    for (const id of plan.hammers) {
      const idx = weaponHammers.findIndex((h) => h.id === id);
      if (idx === -1) return "!";
      indices.push(idx);
    }
    indices.sort((a, b) => a - b);
    const hBits = bitsForMax(weaponHammers.length - 1);
    bw.write(1, 1);
    bw.write(indices.length - 1, hBits);
    for (const idx of indices) bw.write(idx, hBits);
  }

  return sealToken(bw);
}

/**
 * Decodes a compact base64url build token with strict canonical padding,
 * checksum verification, and full game-rule validation.
 */
export function decode(
  token: string,
  options: { allowLegacyConflicts?: boolean } = {},
): Plan | null {
  const opened = openCheckedToken(token);
  if (!opened) return null;
  const { reader: br, verify } = opened;
  const out = fresh();

  // Weapon + Aspect + Rank
  const hasWeapon = br.read(1);
  if (hasWeapon === null) return null;
  if (hasWeapon === 1) {
    const wIdx = br.read(WEAPON_BITS);
    if (wIdx === null || wIdx >= weapons.length) return null;
    const weapon = weapons[wIdx];
    out.weapon = weapon.id;
    const aspectBits = bitsForMax(weapon.aspects.length);
    const aIdx = br.read(aspectBits);
    if (aIdx === null || aIdx > weapon.aspects.length) return null;
    if (aIdx < weapon.aspects.length) {
      const aspect = weapon.aspects[aIdx];
      out.aspect = aspect.name;
      const levelRaw = br.read(bitsForMax(aspect.costs.length - 1));
      if (levelRaw === null) return null;
      const level = levelRaw + 1;
      if (level < 1 || level > aspect.costs.length) return null;
      out.level = level;
    }
  }

  // Keepsake
  const hasKeepsake = br.read(1);
  if (hasKeepsake === null) return null;
  if (hasKeepsake === 1) {
    const kIdx = br.read(KEEPSAKE_BITS);
    if (kIdx === null || kIdx >= keepsakeList.length) return null;
    out.keepsake = keepsakeList[kIdx].id;
  }

  // Companion
  const hasCompanion = br.read(1);
  if (hasCompanion === null) return null;
  if (hasCompanion === 1) {
    const cIdx = br.read(COMPANION_BITS);
    if (cIdx === null || cIdx >= companionList.length) return null;
    out.companion = companionList[cIdx].id;
  }

  // Green Mirror rows
  const hasGreen = br.read(1);
  if (hasGreen === null) return null;
  if (hasGreen === 1) {
    const greenMask = br.read(GREEN_ROWS);
    if (greenMask === null || greenMask === 0) return null;
    for (let i = 0; i < GREEN_ROWS; i++) {
      if (greenMask & (1 << i)) out.green.push(i + 1);
    }
  }

  // Mirror ranks
  const hasMirror = br.read(1);
  if (hasMirror === null) return null;
  if (
    hasMirror === 1 &&
    !readSparseOrMaskRanks(br, mirror, MIRROR_INDEX_BITS, out.ranks)
  ) {
    return null;
  }

  // Pact ranks
  const pactMode = br.read(2);
  if (pactMode === null) return null;
  if (pactMode === 1) {
    const presetIdx = br.read(2);
    if (presetIdx === null || presetIdx >= presetEntries.length) return null;
    Object.assign(out.ranks, presetEntries[presetIdx]);
  } else if (pactMode === 2) {
    const countRaw = br.read(PACT_INDEX_BITS);
    if (countRaw === null) return null;
    const count = countRaw + 1;
    let prev = -1;
    for (let i = 0; i < count; i++) {
      const idx = br.read(PACT_INDEX_BITS);
      if (idx === null || idx <= prev || idx >= pact.length) return null;
      prev = idx;
      const item = pact[idx];
      const levelRaw = br.read(bitsForMax(item.costs.length - 1));
      if (levelRaw === null) return null;
      const level = levelRaw + 1;
      if (level < 1 || level > item.costs.length) return null;
      out.ranks[item.id] = level;
    }
  } else if (pactMode === 3) {
    const active: number[] = [];
    for (let idx = 0; idx < pact.length; idx++) {
      const bit = br.read(1);
      if (bit === null) return null;
      if (bit === 1) active.push(idx);
    }
    if (!active.length) return null;
    for (const idx of active) {
      const item = pact[idx];
      const levelRaw = br.read(bitsForMax(item.costs.length - 1));
      if (levelRaw === null) return null;
      const level = levelRaw + 1;
      if (level < 1 || level > item.costs.length) return null;
      out.ranks[item.id] = level;
    }
  }

  // Boons
  const hasBoons = br.read(1);
  if (hasBoons === null) return null;
  if (hasBoons === 1) {
    const boonMode = br.read(1);
    if (boonMode === null) return null;
    const chosenIndices: number[] = [];
    if (boonMode === 0) {
      const countRaw = br.read(BOON_INDEX_BITS);
      if (countRaw === null) return null;
      const count = countRaw + 1;
      let prev = -1;
      for (let i = 0; i < count; i++) {
        const idx = br.read(BOON_INDEX_BITS);
        if (idx === null || idx <= prev || idx >= boons.length) return null;
        prev = idx;
        chosenIndices.push(idx);
      }
    } else {
      for (let i = 0; i < boons.length; i++) {
        const bit = br.read(1);
        if (bit === null) return null;
        if (bit === 1) chosenIndices.push(i);
      }
      if (!chosenIndices.length) return null;
    }
    const chosenBoons: (typeof boons)[number][] = [];
    for (const idx of chosenIndices) {
      const b = boons[idx];
      if (
        CORE_SLOTS.has(b.kind) &&
        chosenBoons.some((other) => other.kind === b.kind)
      ) {
        return null;
      }
      if (
        !options.allowLegacyConflicts &&
        (incompatibleBoon(b, chosenBoons) || incompatibleItem(b, out))
      ) {
        return null;
      }
      chosenBoons.push(b);
      out.boons.push(b.id);
    }
  }

  // Hammers
  const hasHammers = br.read(1);
  if (hasHammers === null) return null;
  if (hasHammers === 1) {
    if (!out.weapon) return null;
    const weaponHammers = hammersByWeapon.get(out.weapon);
    if (!weaponHammers || !weaponHammers.length) return null;
    const hBits = bitsForMax(weaponHammers.length - 1);
    const countRaw = br.read(hBits);
    if (countRaw === null) return null;
    const count = countRaw + 1;
    let prev = -1;
    const chosenHammers: (typeof hammers)[number][] = [];
    for (let i = 0; i < count; i++) {
      const idx = br.read(hBits);
      if (idx === null || idx <= prev || idx >= weaponHammers.length) {
        return null;
      }
      prev = idx;
      const h = weaponHammers[idx];
      if (!compatible(h, out.aspect)) return null;
      for (const prevH of chosenHammers) {
        if (
          prevH.conflicts.includes(h.name) ||
          h.conflicts.includes(prevH.name)
        ) {
          return null;
        }
      }
      chosenHammers.push(h);
      out.hammers.push(h.id);
    }
  }

  // Strictly enforce zero pad bits and valid 6-bit checksum
  if (!verify()) return null;

  return out;
}
