type CurseTheme = {
  accent: string;
  text: string;
  soft: string;
  glow: string;
  pillBorder: string;
  tagline: string;
};

const CURSE_THEMES: Record<string, CurseTheme> = {
  Weak: {
    accent: "light-dark(#b01c68, #e0489a)",
    text: "light-dark(#9a1358, #ff85c0)",
    soft: "light-dark(#7c1048, #ffc2e0)",
    glow: "light-dark(rgba(176,28,104,0.14), rgba(224,72,154,0.18))",
    pillBorder: "border-weak-edge",
    tagline: "Enemy damage reduction",
  },
  Doom: {
    accent: "light-dark(#a81827, #e63946)",
    text: "light-dark(#941220, #ff6b78)",
    soft: "light-dark(#750e19, #ffc2c8)",
    glow: "light-dark(rgba(168,24,39,0.14), rgba(230,57,70,0.2))",
    pillBorder: "border-doom-edge",
    tagline: "Delayed burst damage",
  },
  Marked: {
    accent: "light-dark(#157a42, #2ecc71)",
    text: "light-dark(#0e6334, #5cf09d)",
    soft: "light-dark(#0c522b, #b8f7d3)",
    glow: "light-dark(rgba(21,122,66,0.14), rgba(46,204,113,0.16))",
    pillBorder: "border-marked-edge",
    tagline: "Critical hit setup",
  },
  Exposed: {
    accent: "light-dark(#9c6b00, #f2b705)",
    text: "light-dark(#7d5400, #ffe184)",
    soft: "light-dark(#664400, #fff0bf)",
    glow: "light-dark(rgba(156,107,0,0.14), rgba(242,183,5,0.17))",
    pillBorder: "border-exposed-edge",
    tagline: "Backstab amplification",
  },
  Chill: {
    accent: "light-dark(#0b6fa4, #38bdf8)",
    text: "light-dark(#085985, #7dd3fc)",
    soft: "light-dark(#07496e, #cceeff)",
    glow: "light-dark(rgba(11,111,164,0.14), rgba(56,189,248,0.18))",
    pillBorder: "border-chill-edge",
    tagline: "Stacking slow & shatter",
  },
  Hangover: {
    accent: "light-dark(#6b21a8, #a855f7)",
    text: "light-dark(#581c87, #d09bff)",
    soft: "light-dark(#481670, #ebd6ff)",
    glow: "light-dark(rgba(107,33,168,0.14), rgba(168,85,247,0.18))",
    pillBorder: "border-hangover-edge",
    tagline: "Stacking damage over time",
  },
  Ruptured: {
    accent: "light-dark(#0f766e, #14b8a6)",
    text: "light-dark(#0d5c56, #5eead4)",
    soft: "light-dark(#0a4d48, #bef7ee)",
    glow: "light-dark(rgba(15,118,110,0.14), rgba(20,184,166,0.17))",
    pillBorder: "border-ruptured-edge",
    tagline: "Knockback movement hazard",
  },
  Jolted: {
    accent: "light-dark(#8a6100, #eab308)",
    text: "light-dark(#735000, #fde047)",
    soft: "light-dark(#5f4200, #fef3a8)",
    glow: "light-dark(rgba(138,97,0,0.14), rgba(234,179,8,0.18))",
    pillBorder: "border-jolted-edge",
    tagline: "Attack retaliation burst",
  },
};

const DEFAULT_THEME: CurseTheme = {
  ...CURSE_THEMES.Doom,
  pillBorder: "border-frame",
  tagline: "Olympian status curse",
};

export function curseTheme(name: string): CurseTheme {
  return CURSE_THEMES[name] ?? DEFAULT_THEME;
}
