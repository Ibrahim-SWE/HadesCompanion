// Keep full utility names here so Tailwind discovers the same classes for
// cards, hover previews, and the plan.
export const rarityColors = {
  common: "text-stat-common",
  rare: "text-stat-rare",
  epic: "text-stat-epic",
  heroic: "text-stat-heroic",
};

const ranks = Object.values(rarityColors);
export function rankColor(index: number, base = rarityColors.common) {
  return index === 0 ? base : (ranks[index] ?? base);
}

export const effectValueColors = [
  "text-strong",
  "text-water",
  "text-magic",
  "text-danger",
];
