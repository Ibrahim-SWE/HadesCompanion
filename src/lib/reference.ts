export type Game = "hades1" | "hades2";
export const categories = {
  boons: "Boons",
  weapons: "Weapons",
  cards: "Arcana Cards",
  gods: "Gods",
  keepsakes: "Keepsakes",
  guides: "Build guides",
};
export type Category = keyof typeof categories;

export function slug(name: string) {
  return name
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function hasBoonGuide(kind: string | null) {
  return kind === "Duo" || kind === "Legendary" || kind === "Infusion";
}

export const guides = [
  {
    game: "hades1",
    slug: "merciful-end",
    name: "Merciful End build",
    sections: ["boons", "weapons", "gods"],
  },
  {
    game: "hades1",
    slug: "32-heat",
    name: "32 Heat Pact setup",
    sections: ["pact", "mirror"],
  },
  {
    game: "hades2",
    slug: "10-grasp",
    name: "10 Grasp Arcana builds",
    sections: ["cards", "boons"],
  },
] as const;
