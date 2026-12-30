import { boons, weapons, hammers, mirror, gifts } from "./catalog.ts";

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

export function incompatibleItem(boon: Boon, equipment: Equipment) {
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

export function incompatibleBoon(boon: Boon, selected: Boon[]) {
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
