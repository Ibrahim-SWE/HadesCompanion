import { boons, gods, gifts, weapons } from "../../hades1/catalog.ts";
import { isHiddenBoon } from "../../hades1/spoilers.ts";
import type { BoonData } from "../../types/hades2.ts";
import boons2 from "../../data/hades2/boons.json" with { type: "json" };
import weapons2 from "../../data/hades2/weapons.json" with { type: "json" };
import gifts2 from "../../data/hades2/keepsakes.json" with { type: "json" };
import cards from "../../data/hades2/arcana_cards.json" with { type: "json" };
import {
  guides,
  hasBoonGuide,
  slug,
  type Category,
  type Game,
} from "../../reference.ts";

export const visibleBoons = boons.filter((b) => !isHiddenBoon(b));
export const visibleGifts = gifts.filter((g) => !g.hidden && !g.companion);
export const boonList = Object.values(boons2) as BoonData[];
export const weaponList = Object.values(weapons2);
export const giftList = Object.values(gifts2);
export const cardList = Object.entries(cards).map(([key, card]) => ({
  ...card,
  key,
}));
export type Entry = { game: Game; category: Category; slug: string };
export const entries: Entry[] = [];
function add(game: Game, category: Category, items: { name: string }[]) {
  for (const item of items)
    entries.push({ game, category, slug: slug(item.name) });
}
add(
  "hades1",
  "boons",
  visibleBoons.filter((b) => hasBoonGuide(b.kind)),
);
add("hades1", "weapons", weapons);
add("hades1", "gods", gods);
add("hades1", "keepsakes", visibleGifts);
add(
  "hades2",
  "boons",
  boonList.filter((b) => hasBoonGuide(b.type)),
);
add("hades2", "weapons", weaponList);
add("hades2", "keepsakes", giftList);
add("hades2", "cards", cardList);
for (const guide of guides)
  entries.push({ game: guide.game, category: "guides", slug: guide.slug });
export const paths = new Map(
  entries.map((entry) => [
    `/${entry.game}/${entry.category}/${entry.slug}`,
    entry,
  ]),
);
if (paths.size !== entries.length)
  throw new Error("Duplicate reference page path");
