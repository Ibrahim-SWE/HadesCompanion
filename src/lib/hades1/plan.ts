import { boons, weapons, hammers, mirror, pact, gifts } from "./catalog.ts";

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

export function encode(plan: Plan) {
  return (
    "1." +
    btoa(
      encodeURIComponent(
        JSON.stringify(
          Object.fromEntries(
            Object.entries(plan).filter(
              ([key, value]) =>
                JSON.stringify(defaults[key as keyof Plan]) !==
                JSON.stringify(value),
            ),
          ),
        ),
      ),
    )
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "")
  );
}

export function decode(
  token: string,
  options: { allowLegacyConflicts?: boolean } = {},
): Plan | null {
  if (!token.startsWith("1.") || token.length > 24000) return null;
  try {
    const parsed: unknown = JSON.parse(
      decodeURIComponent(
        atob(token.slice(2).replaceAll("-", "+").replaceAll("_", "/")),
      ),
    );
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const raw = {
      ...fresh(),
      ...(parsed as Record<string, unknown>),
    };
    const out = fresh();
    const weapon =
      typeof raw.weapon === "string"
        ? weapons.find((w) => w.id === raw.weapon)
        : undefined;
    if (typeof raw.weapon !== "string" || typeof raw.aspect !== "string") {
      return null;
    }
    const aspect =
      raw.aspect && weapon
        ? weapon.aspects.find((a) => a.name === raw.aspect)
        : undefined;
    if ((raw.weapon && !weapon) || (raw.aspect && !aspect)) {
      return null;
    }
    const maxLevel = aspect ? aspect.costs.length : 1;
    if (
      typeof raw.level !== "number" ||
      !Number.isInteger(raw.level) ||
      raw.level < 1 ||
      raw.level > maxLevel
    ) {
      return null;
    }
    out.level = raw.level;
    out.weapon = weapon?.id ?? "";
    out.aspect = aspect?.name ?? "";

    for (const key of ["keepsake", "companion"] as const) {
      const value = raw[key];
      if (typeof value !== "string") return null;
      if (
        value &&
        !gifts.some(
          (x) => x.id === value && x.companion === (key === "companion"),
        )
      ) {
        return null;
      }
      out[key] = value;
    }

    if (
      !raw.ranks ||
      typeof raw.ranks !== "object" ||
      Array.isArray(raw.ranks)
    ) {
      return null;
    }
    const rawRanks = raw.ranks as Record<string, unknown>;
    const validRankIds = new Set([...mirror, ...pact].map((i) => i.id));
    for (const key of Object.keys(rawRanks)) {
      if (!validRankIds.has(key)) return null;
    }
    for (const item of [...mirror, ...pact]) {
      const level = rawRanks[item.id] ?? 0;
      if (
        typeof level !== "number" ||
        !Number.isInteger(level) ||
        level < 0 ||
        level > item.costs.length
      ) {
        return null;
      }
      if (level) out.ranks[item.id] = level;
    }

    for (const k of ["boons", "hammers", "green"] as const) {
      const value = raw[k] as unknown;
      if (
        !Array.isArray(value) ||
        new Set<unknown>(value).size !== value.length
      ) {
        return null;
      }
    }
    const rawGreen = raw.green as unknown[];
    if (
      !rawGreen.every(
        (n): n is number =>
          typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 12,
      )
    ) {
      return null;
    }
    out.green = rawGreen;

    const rawBoons = raw.boons as unknown[];
    const boonMap = new Map(boons.map((x) => [x.id, x]));
    const chosenBoons: (typeof boons)[number][] = [];
    for (const id of rawBoons) {
      if (typeof id !== "string") return null;
      const b = boonMap.get(id);
      if (!b) return null;
      if (
        CORE_SLOTS.has(b.kind) &&
        chosenBoons.some((other) => other.kind === b.kind)
      )
        return null;
      // A catalog update can change eligibility. Keep structurally valid saved
      // plans editable so the player can resolve conflicts without losing work.
      if (
        !options.allowLegacyConflicts &&
        (incompatibleBoon(b, chosenBoons) || incompatibleItem(b, out))
      )
        return null;
      chosenBoons.push(b);
    }
    out.boons = rawBoons as string[];

    const rawHammers = raw.hammers as unknown[];
    const hammerMap = new Map(hammers.map((x) => [x.id, x]));
    const chosenHammers: (typeof hammers)[number][] = [];
    for (const id of rawHammers) {
      if (typeof id !== "string") return null;
      const h = hammerMap.get(id);
      if (!h || h.weapon !== out.weapon || !compatible(h, out.aspect)) {
        return null;
      }
      for (const prev of chosenHammers) {
        if (
          prev.conflicts.includes(h.name) ||
          h.conflicts.includes(prev.name)
        ) {
          return null;
        }
      }
      chosenHammers.push(h);
    }
    out.hammers = rawHammers as string[];

    return out;
  } catch {
    return null;
  }
}
