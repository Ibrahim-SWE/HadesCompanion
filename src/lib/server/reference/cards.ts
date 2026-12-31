import cards from "../../data/hades2/arcana_cards.json" with { type: "json" };
import { buildArcanaGrid, getNeighborIndices } from "../../arcana-grid.ts";
import {
  computeActiveCards,
  isAwakeningCard,
  sumGraspCost,
} from "../../arcana-awakening.ts";
import { buildCardBuildReplaceHref, CARDS_PATH } from "../../cards-url.ts";
import { cardList } from "./index.ts";
import { find, link, type Reference } from "./model.ts";
import { materials } from "./equipment.ts";

const grid = buildArcanaGrid(cards);
const effects: Record<keyof typeof cards, string> = {
  "The Sorceress": "Faster Ω Moves",
  "The Wayward Son": "Health restored after leaving a Location",
  "The Huntress": "Attack and Special damage while below full Magick",
  Eternity: "Duration of the slowdown while Channeling Ω Moves",
  "The Moon": "Automatic Hex charge per second in Magick",
  "The Furies": "Damage against foes inside your Casts",
  Persistence: "Maximum Health and Magick",
  "The Messenger": "Movement speed and brief Impervious protection on Cast",
  "The Unseen": "Magick restored per second",
  Night: "Critical chance for each move in an Ω Combo",
  "The Swift Runner": "Sprint speed and the ability to pass through most foes",
  Death: "Extra uses of Death Defiance",
  "The Centaur": "Maximum Health and Magick gained every five Locations",
  Origination:
    "Damage against foes with at least two Curses from different Olympians",
  "The Lovers": "Hits that deal zero damage in Guardian Encounters",
  "The Enchantress": "Dice for changing Location rewards",
  "The Boatman": "Starting Gold",
  "The Artificer": "Chances to turn a Minor Find into a random Major Find",
  Excellence: "Increased chance of Legendary or Rare and better Boons",
  "The Queen": "Increased chance of Duo Boons",
  "The Fates": "Extra dice",
  "The Champions": "Dice for changing Boons and other choices",
  Strength:
    "Damage taken while out of Death Defiance, with an additional 20% damage dealt",
  Divinity: "Increased chance of Epic Boons",
  Judgement:
    "Random inactive Arcana Cards activated after defeating a Guardian",
};

export function deck(manualCards: string[], graspBudget: number) {
  const { active, awakened } = computeActiveCards(manualCards, grid);
  const used = sumGraspCost(active, grid);
  if (
    used > graspBudget ||
    manualCards.some((n) => !grid.nameToNumber.has(n) || isAwakeningCard(n))
  )
    throw new Error("Invalid example deck");
  return {
    path: buildCardBuildReplaceHref(
      { manualCards, graspBudget },
      CARDS_PATH,
      grid.nameToNumber,
    ),
    used,
    awakened,
  };
}

export function cardPage(id: string): Reference {
  const c = find(cardList, id);
  const position = grid.nameToIndex.get(c.key)!;
  const neighbors = getNeighborIndices(position).map((i) => cardList[i]);
  const awakened = isAwakeningCard(c.key);
  const effect = effects[c.key as keyof typeof cards];
  const action = awakened
    ? { name: "Check Awakening in planner", path: CARDS_PATH }
    : { name: "Start a build with this card", path: deck([c.key], 30).path };
  return {
    name: c.name,
    title: `${c.name} – Hades 2 Arcana ${awakened ? "Awakening" : "Card"} & Upgrade Costs`,
    label: `Arcana ${position + 1} · ${c.graspCost} Grasp`,
    art: c.image_file,
    action,
    summary:
      effect +
      ". " +
      (awakened
        ? "Awakening requires no Grasp."
        : `This Hades II Arcana Card uses ${c.graspCost} Grasp.`),
    parts: [
      {
        heading: awakened ? "How to awaken " + c.name : "Altar position",
        text: [
          c.note,
          `Row ${grid.cards[position].row + 1}, column ${grid.cards[position].col + 1} on the Altar of Ashes.`,
        ]
          .filter(Boolean)
          .join(" "),
      },
      {
        heading: "Effects and costs by rank",
        rows: c.effect_values.map((v, i) => ({
          name: `Rank ${i + 1} · ${v}`,
          path: i >= c.upgradeCosts.length ? "/hades2/gods/Circe" : undefined,
          detail:
            i < c.upgradeCosts.length
              ? c.upgradeCosts[i]
                  .map((t) => materials(t as Record<string, number>))
                  .join(" + ")
              : "Circe’s Lapis Lazuli Insight",
        })),
      },
      {
        heading: "Surrounding cards",
        rows: neighbors.map((other) =>
          link(
            "hades2",
            "cards",
            other.name,
            other.graspCost +
              " Grasp · " +
              effects[other.key as keyof typeof cards],
          ),
        ),
      },
      {
        heading: "Build guide",
        rows: [
          { name: "Two builds for 10 Grasp", path: "/hades2/guides/10-grasp" },
        ],
      },
    ],
  };
}
