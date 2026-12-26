import { boons, hammers, gifts, weapons, type Boon } from "./catalog.ts";

export const hiddenAspects = new Set(
  weapons.flatMap((w) => w.aspects.filter((a) => a.hidden).map((a) => a.name)),
);

export const hiddenAspectLabels = new Set(
  [...hiddenAspects].map((name) => `Aspect of ${name}`),
);

export const hiddenGifts = new Set(
  gifts.filter((g) => g.hidden).map((g) => g.name),
);

export const hiddenGiftIds = new Set(
  gifts.filter((g) => g.hidden).map((g) => g.id),
);

export function isHiddenRef(name: string): boolean {
  return (
    hiddenAspectLabels.has(name) ||
    hiddenGifts.has(name) ||
    hiddenBoons.has(name) ||
    hiddenUpgrades.has(name)
  );
}

export function isHiddenBoon(boon: Pick<Boon, "needs">): boolean {
  // Trippy Flare can also be offered with Hera, a public aspect.
  return boon.needs.some(
    (g) =>
      g.options.length > 0 &&
      g.options.every((opt) => hiddenAspectLabels.has(opt)),
  );
}

const hiddenBoons = new Set(boons.filter(isHiddenBoon).map((b) => b.name));
const hiddenUpgrades = new Set(
  hammers
    .filter((h) => h.requires.some((a) => isHiddenAspect(h.weapon, a)))
    .map((h) => h.name),
);

export function maskRef(name: string, spoilers: boolean): string {
  if (spoilers) return name;
  if (hiddenBoons.has(name)) return "Hidden boon";
  if (hiddenUpgrades.has(name)) return "Hidden aspect upgrade";
  if (hiddenAspectLabels.has(name)) {
    const aspectName = name.slice("Aspect of ".length);
    const weapon = weapons.find((w) =>
      w.aspects.some((a) => a.name === aspectName && a.hidden),
    );
    return weapon ? `Hidden ${weapon.name} aspect` : "Hidden aspect";
  }
  if (hiddenGifts.has(name)) {
    const gift = gifts.find((g) => g.name === name);
    return gift?.companion ? "Hidden companion" : "Hidden keepsake";
  }
  return name;
}

export function isHiddenAspect(weaponId: string, aspectName: string): boolean {
  const weapon = weapons.find((w) => w.id === weaponId);
  return Boolean(
    weapon?.aspects.some((a) => a.name === aspectName && a.hidden),
  );
}

export function maskAspect(
  weaponId: string,
  aspectName: string,
  spoilers: boolean,
): string {
  if (spoilers || !aspectName) return aspectName;
  return isHiddenAspect(weaponId, aspectName) ? "Hidden aspect" : aspectName;
}
