// One complete set of roles per card variant. Keep the two games' defaults
// independent and let the CSS palette resolve light and dark colors.
type BoonTheme = {
  accent: string;
  card: string;
  stripe: string;
  effect: string;
  label: string;
  divider: string;
  badge: string;
};

const hades1: Record<string, BoonTheme> = {
  duo: {
    accent: "#2ecc71",
    card: "bg-linear-to-r from-duo-start to-duo-end border-duo-edge hover:border-[#e6b84d] hover:shadow-[0_2px_16px_rgba(46,204,113,0.24)]",
    stripe: "from-[#52f09a]/90",
    effect:
      "bg-duo-surface border-success-edge shadow-[inset_0_1px_0_rgba(255,223,150,0.12)]",
    label: "text-success",
    divider: "text-[#1e7a46]",
    badge: "border-duo-highlight text-success bg-duo-surface",
  },
  legendary: {
    accent: "#f2b705",
    card: "bg-linear-to-r from-legendary-start to-legendary-end border-legendary-edge hover:border-[#ff4d5e] hover:shadow-[0_2px_16px_rgba(242,183,5,0.24)]",
    stripe: "from-[#ffe184]/90",
    effect:
      "bg-legendary-surface border-warning-edge shadow-[inset_0_1px_0_rgba(255,156,84,0.12)]",
    label: "text-title",
    divider: "text-[#8f6514]",
    badge: "border-legendary-highlight text-title bg-legendary-surface",
  },
  blessing: {
    accent: "#f0e6d2",
    card: "bg-linear-to-r from-blessing-start to-blessing-end border-blessing-edge hover:border-[#f0e6d2]/60 hover:shadow-[0_2px_16px_rgba(240,230,210,0.18)]",
    stripe: "from-[#ffffff]/70",
    effect:
      "bg-blessing-surface border-[#85798a] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]",
    label: "text-blessing-ink",
    divider: "text-[#85798a]",
    badge: "border-blessing-outline text-blessing-ink bg-blessing-surface",
  },
  curse: {
    accent: "#d63384",
    card: "bg-linear-to-r from-curse-start to-curse-end border-curse-edge hover:border-[#e0489a] hover:shadow-[0_2px_16px_rgba(214,51,132,0.34)]",
    stripe: "from-[#ff7ab8]/85",
    effect:
      "bg-curse-surface border-weak-edge shadow-[inset_0_1px_0_rgba(168,59,91,0.15)]",
    label: "text-curse-ink",
    divider: "text-[#6e1b44]",
    badge: "border-curse-outline text-curse-label bg-curse-surface",
  },
  default: {
    accent: "#e63946",
    card: "bg-linear-to-r from-card-start to-card-end border-edge hover:border-[#d1293b] hover:shadow-[0_2px_14px_rgba(230,57,70,0.24)]",
    stripe: "from-[#ff4d5e]/75",
    effect:
      "bg-inset border-edge-muted shadow-[inset_0_1px_0_rgba(255,190,112,0.08)]",
    label: "text-accent",
    divider: "text-[#591d2a]",
    badge: "border-edge-strong text-label bg-control",
  },
};

const hades2: Record<string, BoonTheme> = {
  duo: {
    accent: "#3e9e57",
    card: "bg-linear-to-r from-duo-start to-duo-end border-duo-edge hover:border-duo-hover hover:shadow-[0_2px_14px_rgba(62,158,87,0.15)]",
    stripe: "from-bar",
    effect:
      "bg-duo-surface border-edge-strong shadow-[inset_0_1px_0_rgba(70,240,143,0.12)]",
    label: "text-accent",
    divider: "text-[#2d5a3c]",
    badge: "border-edge-strong text-accent bg-duo-surface",
  },
  legendary: {
    accent: "#c8911f",
    card: "bg-linear-to-r from-legendary-start to-legendary-end border-legendary-edge hover:border-[#c8911f] hover:shadow-[0_2px_14px_rgba(200,145,31,0.15)]",
    stripe: "from-[#c8911f]/80",
    effect:
      "bg-legendary-surface border-legendary-outline shadow-[inset_0_1px_0_rgba(200,145,31,0.12)]",
    label: "text-gold",
    divider: "text-[#5a4518]",
    badge: "border-legendary-outline text-gold bg-legendary-surface",
  },
  infusion: {
    accent: "#9c37a6",
    card: "bg-linear-to-r from-infusion-start to-infusion-end border-infusion-edge hover:border-[#9c37a6] hover:shadow-[0_2px_14px_rgba(156,55,166,0.15)]",
    stripe: "from-[#c071ff]/80",
    effect:
      "bg-infusion-surface border-infusion-highlight shadow-[inset_0_1px_0_rgba(156,55,166,0.12)]",
    label: "text-magic",
    divider: "text-[#4a2458]",
    badge: "border-infusion-highlight text-magic bg-infusion-surface",
  },
  blessing: {
    accent: "#d8e4da",
    card: "bg-linear-to-r from-neutral-start to-neutral-end border-neutral-outline hover:border-[#e5f4e7]/60 hover:shadow-[0_2px_14px_rgba(229,244,231,0.12)]",
    stripe: "from-[#e5f4e7]/50",
    effect:
      "bg-neutral-surface border-neutral-highlight shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]",
    label: "text-ink",
    divider: "text-[#6a756c]",
    badge: "border-neutral-frame text-ink bg-neutral-surface",
  },
  curse: {
    accent: "#8b2d5c",
    card: "bg-linear-to-r from-curse-start to-curse-end border-curse-edge hover:border-[#7a2248] hover:shadow-[0_2px_14px_rgba(92,24,56,0.35)]",
    stripe: "from-[#8b2d5c]/70",
    effect:
      "bg-curse-surface border-curse-outline shadow-[inset_0_1px_0_rgba(139,45,92,0.15)]",
    label: "text-curse-ink",
    divider: "text-[#3d1028]",
    badge: "border-curse-highlight text-curse-label bg-curse-surface",
  },
  default: {
    accent: "#3a3a3a",
    card: "bg-well border-neutral-line hover:border-[#383838] hover:shadow-[0_2px_12px_rgba(0,0,0,0.6)]",
    stripe: "from-white/20",
    effect:
      "bg-neutral border-neutral-edge shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
    label: "text-strong",
    divider: "text-disabled",
    badge: "border-neutral-edge text-strong bg-neutral",
  },
};

export function boonTheme(game: "hades1" | "hades2", kind: string): BoonTheme {
  const palette = game === "hades1" ? hades1 : hades2;
  const key = kind.toLowerCase();
  return Object.hasOwn(palette, key) ? palette[key] : palette.default;
}
