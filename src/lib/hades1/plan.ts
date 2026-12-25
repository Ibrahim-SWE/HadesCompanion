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

export function boonConflict(
  boon: (typeof boons)[number],
  plan: Pick<Plan, "boons" | "weapon" | "aspect" | "keepsake" | "green">,
): string | null {
  const selected = boons.filter((x) => plan.boons.includes(x.id));
  for (const other of selected) {
    if (other.id === boon.id) continue;
    if (
      other.excludes.includes(boon.name) ||
      boon.excludes.includes(other.name)
    ) {
      return other.name;
    }
    if (CORE_SLOTS.has(boon.kind) && boon.kind === other.kind) {
      return other.name;
    }
  }
  if (plan.aspect) {
    const aspectLabel = `Aspect of ${plan.aspect}`;
    if (boon.excludes.includes(aspectLabel)) {
      return aspectLabel;
    }
  }
  if (plan.keepsake) {
    const keepsake = gifts.find((g) => g.id === plan.keepsake);
    if (keepsake && boon.excludes.includes(keepsake.name)) {
      return keepsake.name;
    }
  }
  const activeMirrorNames = new Set(
    mirror
      .filter((t) => t.side === Number(plan.green.includes(t.row)))
      .map((t) => t.name),
  );
  for (const ex of boon.excludes) {
    if (activeMirrorNames.has(ex) && mirror.some((m) => m.name === ex)) {
      return ex;
    }
  }
  return null;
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

export function decode(token: string): Plan | null {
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
    const seenSlots = new Set<string>();
    const chosenBoons: (typeof boons)[number][] = [];
    for (const id of rawBoons) {
      if (typeof id !== "string") return null;
      const b = boonMap.get(id);
      if (!b) return null;
      if (CORE_SLOTS.has(b.kind)) {
        if (seenSlots.has(b.kind)) return null;
        seenSlots.add(b.kind);
      }
      for (const prev of chosenBoons) {
        if (prev.excludes.includes(b.name) || b.excludes.includes(prev.name)) {
          return null;
        }
      }
      if (out.aspect && b.excludes.includes(`Aspect of ${out.aspect}`)) {
        return null;
      }
      if (out.keepsake) {
        const ks = gifts.find((g) => g.id === out.keepsake);
        if (ks && b.excludes.includes(ks.name)) return null;
      }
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
