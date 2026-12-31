import type { Section } from "./games.ts";
// Social crawlers read prerendered HTML, so resolve the origin at build time.
const previewOrigin = import.meta.env.VITE_PREVIEW_ORIGIN;
export const SITE_ORIGIN = previewOrigin
  ? new URL(previewOrigin).origin
  : "https://hadescompanion.com";
export const SITE_NAME = "Hades Companion";
export const FAVICON_PATH = "/favicon.png";
export const HOME_FAVICON_PATH = "/home-favicon.png";
export const HADES1_FAVICON_PATH = "/hades1-favicon.png";

export type SeoMeta = {
  title: string;
  description: string;
  canonicalPath: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
};

export function sharingCard(path: string) {
  const section = path.split("/")[1];
  const card = section === "hades1" || section === "hades2" ? section : "home";
  const alt = {
    home: "Hades Companion with Zagreus and Melinoë",
    hades1: "Hades Companion with Zagreus",
    hades2: "Hades II Companion with Melinoë",
  };
  return { url: absoluteUrl(`/og/${card}.jpg`), alt: alt[card] };
}

export function absoluteUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export function seoTitle(...parts: string[]): string {
  const filtered = parts.filter(Boolean);
  if (filtered.length === 0) return SITE_NAME;
  return [...filtered, SITE_NAME].join(" | ");
}

export const PAGE_SEO = {
  home: {
    title: "Hades Companion – Hades 1 & 2 Build Planners and Boons",
    description:
      "Plan a Hades or Hades II run. Check Duo boon requirements, compare weapons, calculate Heat and share Arcana builds.",
    canonicalPath: "/",
  },
  hades1Home: {
    title: "Hades 1 Build Planner, Boons & Infernal Arms | Hades Companion",
    description:
      "Build a loadout for Zagreus. Check boon combinations and Hammer conflicts, budget Darkness at the Mirror and plan your Pact of Punishment.",
    canonicalPath: "/hades1",
  },
  hades2Home: {
    title: seoTitle("Hades 2 Boons, Weapons & Arcana Planner"),
    description:
      "Plan a run for Melinoë with a shareable Arcana build, searchable boons, Nocturnal Arms, keepsakes and Cauldron recipes.",
    canonicalPath: "/hades2",
  },
  gods: {
    title: seoTitle("Hades 2 Gods, Characters & Boons"),
    description:
      "Gods and characters who grant boons and offerings in Hades 2. Browse keepsakes, curses, and every boon they offer.",
    canonicalPath: "/hades2/gods",
  },
  boons: {
    title: seoTitle("Hades 2 Boons – Duos, Legendaries & Infusions"),
    description:
      "Browse and filter all boons in Hades 2. Use search or filters to narrow results by god, type, element, and rarity.",
    canonicalPath: "/hades2/boons",
  },
  weapons: {
    title: seoTitle("Hades 2 Weapons, Aspects & Hammer Upgrades"),
    description:
      "The weapons of Melinoë, their Aspects, and Daedalus Hammer upgrades in Hades 2.",
    canonicalPath: "/hades2/weapons",
  },
  cards: {
    title: seoTitle("Hades 2 Arcana Cards & Grasp Planner"),
    description:
      "Plan and share a Hades 2 Arcana build. Set your Grasp budget, check which cards awaken and compare rank effects and upgrade costs.",
    canonicalPath: "/hades2/cards",
  },
  keepsakes: {
    title: seoTitle("Hades 2 Keepsakes, Effects & Ranks"),
    description:
      "Gifts from allies in Hades 2 that grow stronger as you complete runs. Find every keepsake and who gifts it.",
    canonicalPath: "/hades2/keepsakes",
  },
  curses: {
    title: seoTitle("Hades 2 Curses & Status Effects"),
    description:
      "A list of all curses and status effects in Hades 2. Find boons that apply each curse.",
    canonicalPath: "/hades2/curses",
  },
  animals: {
    title: seoTitle("Hades 2 Animal Familiars & Upgrades"),
    description:
      "Animal familiars in Hades 2. See how to unlock and upgrade each pet and the bonuses they grant.",
    canonicalPath: "/hades2/animals",
  },
  tools: {
    title: seoTitle("Hades 2 Gathering Tools & Unlock Costs"),
    description:
      "Unlock and upgrade gathering tools in Hades 2 to collect resources from the Underworld and Surface.",
    canonicalPath: "/hades2/tools",
  },
  cauldron: {
    title: seoTitle("Hades 2 Cauldron – Incantations & Alchemy"),
    description:
      "Alchemy recipes and incantations at the Crossroads in Hades 2. See costs, effects, unlock requirements, and prerequisites.",
    canonicalPath: "/hades2/cauldron",
  },
  notFound: {
    title: seoTitle("Page Not Found"),
    description:
      "This path leads nowhere in the Underworld. Return to Hades Companion.",
    canonicalPath: "/",
    noindex: true,
  },
  error: {
    title: seoTitle("Error"),
    description: "Something went wrong. Return to Hades Companion.",
    canonicalPath: "/",
    noindex: true,
  },
} satisfies Record<string, SeoMeta>;

export function godPageSeo(godName: string, description: string): SeoMeta {
  const truncated =
    description.length > 155 ? description.slice(0, 152) + "..." : description;
  return {
    title: seoTitle(`Hades 2 ${godName} – Boons & Gifts`),
    description: truncated,
    canonicalPath: `/hades2/gods/${encodeURIComponent(godName)}`,
  };
}

const hades1Pages: Record<Section, [string, string]> = {
  gods: [
    "Gods, Boons & Status Curses",
    "Compare Hades gods by their boons, keepsakes and curses. Find the Olympians you need for your next Duo boon.",
  ],
  boons: [
    "Boons – Duo & Legendary Requirements",
    "Filter Hades boons by god or slot. Check Duo and Legendary prerequisites, conflicts and what each choice unlocks for Zagreus.",
  ],
  weapons: [
    "Infernal Arms, Aspects & Titan Blood Costs",
    "Choose a Hades weapon, compare its Aspects at each rank and check the Titan Blood cost and compatible Daedalus Hammers.",
  ],
  hammers: [
    "Daedalus Hammer Upgrades & Compatibility",
    "Find compatible Hammer upgrades for each Infernal Arm and Aspect. Check conflicting upgrades before adding them to a build.",
  ],
  keepsakes: [
    "Keepsakes & Gift Effects",
    "Compare Hades keepsake effects and find who gives each one. Track unlocks and equip a keepsake in your build.",
  ],
  companions: [
    "Companions & Ambrosia Upgrades",
    "Compare Companion summons and Ambrosia costs in Hades. Track your unlocks and choose a Companion for your run.",
  ],
  curses: [
    "Status Curses & Related Boons",
    "Find the gods and boons behind Doom, Weak, Chill and other Hades status curses. Check what applies or strengthens each effect.",
  ],
  mirror: [
    "Mirror of Night – Darkness Calculator",
    "Calculate Darkness costs for Mirror of Night talents, compare both sides of each row and see how Routine Inspection affects your build.",
  ],
  pact: [
    "Pact of Punishment – Heat Calculator",
    "Choose Pact conditions and calculate Heat in Hades. Start with an 8, 16 or 32 Heat preset and adjust each rank for your run.",
  ],
  build: [
    "Build Planner & Loadout Builder",
    "Plan and share a Hades build with weapons, boons, Hammers, keepsakes, Mirror talents and Pact conditions. Check missing prerequisites.",
  ],
};

export function hades1Seo(section: Section): SeoMeta {
  const [topic, description] = hades1Pages[section];
  return {
    title: seoTitle(`Hades 1 ${topic}`),
    description,
    canonicalPath: `/hades1/${section}`,
  };
}
