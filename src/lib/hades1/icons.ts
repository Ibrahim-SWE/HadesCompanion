export const TALENT_ICONS = new Set([
  "shadow-presence",
  "fiery-presence",
  "chthonic-vitality",
  "dark-regeneration",
  "death-defiance",
  "stubborn-defiance",
  "ruthless-reflex",
  "boiling-blood",
  "abyssal-blood",
  "infernal-soul",
  "stygian-soul",
  "deep-pockets",
  "golden-touch",
  "thick-skin",
  "high-confidence",
  "privileged-status",
  "dark-foresight",
  "gods-pride",
  "fated-authority",
  "fated-persuasion",
]);

export const BOON_TALENTS = new Set([
  "family-favorite",
  "olympian-favor",
  "gods-legacy",
]);

export const PACT_ICONS = new Set([
  "hard-labor",
  "lasting-consequences",
  "convenience-fee",
  "jury-summons",
  "calisthenics-program",
  "benefits-package",
  "middle-management",
  "underworld-customs",
  "forced-overtime",
  "heightened-security",
  "routine-inspection",
  "damage-control",
  "approval-process",
  "tight-deadline",
]);

export function mirrorIconId(id: string): string {
  if (TALENT_ICONS.has(id)) return `talent-${id}`;
  if (BOON_TALENTS.has(id)) return "boon";
  return "darkness";
}

export function pactIconId(id: string): string {
  if (id === "extreme-measures") return "extreme-measures";
  if (PACT_ICONS.has(id)) return `pact-${id}`;
  return "heat";
}
