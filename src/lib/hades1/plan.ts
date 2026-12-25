import { boons, weapons, hammers, mirror, pact, gifts } from "./catalog.ts";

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
    !aspect ||
    ((!h.requires.length || h.requires.includes(aspect)) &&
      !h.excludes.includes(aspect))
  );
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
    const raw = {
      ...fresh(),
      ...JSON.parse(
        decodeURIComponent(
          atob(token.slice(2).replaceAll("-", "+").replaceAll("_", "/")),
        ),
      ),
    };
    const out = fresh();
    const weapon = weapons.find((w) => w.id === raw.weapon);
    if (
      (raw.weapon && !weapon) ||
      (raw.aspect && !weapon?.aspects.some((a) => a.name === raw.aspect))
    )
      return null;
    if (!Number.isInteger(raw.level) || raw.level < 1 || raw.level > 5)
      return null;
    out.level = raw.level;
    out.weapon = weapon?.id ?? "";
    out.aspect = raw.aspect || "";
    for (const key of ["keepsake", "companion"] as const) {
      if (
        raw[key] &&
        !gifts.some(
          (x) => x.id === raw[key] && x.companion === (key === "companion"),
        )
      )
        return null;
      out[key] = raw[key] || "";
    }
    for (const item of [...mirror, ...pact]) {
      const level = raw.ranks[item.id] ?? 0;
      if (!Number.isInteger(level) || level < 0 || level > item.costs.length)
        return null;
      if (level) out.ranks[item.id] = level;
    }
    for (const k of ["boons", "hammers", "green"] as const)
      if (!Array.isArray(raw[k]) || new Set(raw[k]).size !== raw[k].length)
        return null;
    if (
      !raw.green.every((n: number) => Number.isInteger(n) && n >= 1 && n <= 12)
    )
      return null;
    if (!raw.boons.every((id: string) => boons.some((x) => x.id === id)))
      return null;
    if (
      !raw.hammers.every((id: string) =>
        hammers.some(
          (x) =>
            x.id === id && x.weapon === out.weapon && compatible(x, out.aspect),
        ),
      )
    )
      return null;
    return { ...out, green: raw.green, boons: raw.boons, hammers: raw.hammers };
  } catch {
    return null;
  }
}
