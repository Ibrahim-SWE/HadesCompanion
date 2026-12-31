import { weapons, hammers } from "../../hades1/catalog.ts";
import { isHiddenRef } from "../../hades1/spoilers.ts";
import { compatible } from "../../hades1/plan-rules.ts";
import { slug, type Game } from "../../reference.ts";
import { giftList, visibleGifts, weaponList } from "./index.ts";
import { find, link, rich, type Part, type Reference } from "./model.ts";
import { godLinks, fromGod } from "./boons.ts";

export function materials(cost: Record<string, number> | string) {
  return typeof cost === "string"
    ? cost
    : Object.entries(cost)
        .map(([resource, n]) => n + " " + resource)
        .join(" + ");
}

export function weaponPage(game: Game, id: string): Reference {
  if (game === "hades1") {
    const w = find(weapons, id);
    const upgrades = hammers.filter(
      (h) => h.weapon === w.id && !isHiddenRef(h.name),
    );
    const parts: Part[] = w.aspects
      .filter((a) => !a.hidden)
      .map((a) => ({
        heading: "Aspect of " + a.name,
        text: a.effect,
        rows: [
          {
            name: "Titan Blood by rank",
            detail:
              a.costs.join(" / ") +
              " · " +
              a.costs.reduce((a, b) => a + b, 0) +
              " total",
          },
          {
            name: "Compatible Hammers",
            detail: upgrades
              .filter((h) => compatible(h, a.name))
              .map((h) => h.name)
              .join(", "),
          },
        ],
      }));
    parts.push({
      heading: "Daedalus Hammer effects",
      rows: upgrades.map((h) => ({ name: h.name, detail: h.effect })),
    });
    return {
      name: w.name,
      label: w.code + " · Infernal Arms",
      art: w.id,
      summary: `${w.code === "Stygius" ? "Stygius is available from the start." : "Unlock " + w.code + " with " + w.unlock + "."} Compare Titan Blood costs by rank and see which Daedalus Hammers fit each standard Aspect.`,
      title: `${w.name} (${w.code}) – Hades 1 Aspects & Hammers`,
      action: {
        name: "Check Hammer conflicts",
        path: "/hades1/hammers?weapon=" + w.id,
      },
      parts,
    };
  }
  const w = find(weaponList, id);
  const parts: Part[] = w.aspects.map((a) => ({
    heading: a.name,
    text: [rich(a.description_rich), a.effect?.replace(/:$/, "")]
      .filter(Boolean)
      .join(" "),
    rows: a.effect_ranks.map((r, i) => ({
      name:
        (typeof r.upgrade_cost === "string" && r.upgrade_cost.includes("Boon")
          ? "Bonus"
          : "Rank " + (i + 1)) +
        " · " +
        r.effect_value,
      detail: materials(r.upgrade_cost as Record<string, number> | string),
    })),
  }));
  parts.push({
    heading: "Daedalus Hammer upgrades",
    rows: w.upgrades.map((h) => ({
      name: h.name,
      detail: rich(h.description_rich),
    })),
  });
  parts.push({
    heading: "Related boon",
    rows: [
      link(
        "hades2",
        "boons",
        "Premium Service",
        "Check how to qualify for the extra weapon rank.",
      ),
    ],
  });
  return {
    name: w.name,
    label: "Hades II · Nocturnal Arms",
    art: w.image_path,
    title: `${w.name} – Hades 2 Aspects & Hammer Upgrades`,
    summary: `Compare the ${w.aspects.length} Aspects of the ${w.name} in Hades 2. Check each rank’s bonus and resource cost, then compare ${w.upgrades.length} Hammer upgrades.`,
    action: {
      name: "View weapon and upgrade art",
      path: "/hades2/weapons?weapon=" + encodeURIComponent(w.name),
    },
    parts,
  };
}

// Group by the decision a player is making, independent of unlock order.
const comparisons: Record<Game, string[][]> = {
  hades1: [
    [
      "Old Spiked Collar",
      "Lucky Tooth",
      "Evergreen Acorn",
      "Broken Spearpoint",
      "Myrmidon Bracer",
      "Harpy Feather Duster",
    ],
    [
      "Black Shawl",
      "Distant Memory",
      "Pierced Butterfly",
      "Lambent Plume",
      "Shattered Shackle",
      "Skull Earring",
    ],
    ["Bone Hourglass", "Chthonic Coin Purse", "Cosmic Egg"],
  ],
  hades2: [
    [
      "Knuckle Bones",
      "Ghost Onion",
      "Luckier Tooth",
      "Engraved Pin",
      "Silken Sash",
      "Fig Leaf",
      "Gorgon Amulet",
    ],
    [
      "Evil Eye",
      "Discordant Bell",
      "White Antler",
      "Lion Fang",
      "Blackened Fleece",
      "Metallic Droplet",
    ],
    [
      "Silver Wheel",
      "Gold Purse",
      "Moon Beam",
      "Experimental Hammer",
      "Crystal Figurine",
    ],
    [
      "Aromatic Phial",
      "Concave Stone",
      "Transcendent Embryo",
      "Jeweled Pom",
      "Calling Card",
      "Time Piece",
    ],
  ],
};

function effect(g: (typeof giftList)[number], value: string) {
  const line = rich(g.description_rich, value);
  switch (g.name) {
    case "Metallic Droplet":
      return line + " seconds.";
    case "Gorgon Amulet":
      return line + " rarity.";
    case "Evil Eye":
      return line.replace("to the last foe", "damage to the last foe");
    case "Knuckle Bones":
      return line.replace("loses -", "loses ").replace("%.", "% Health.");
    default:
      return line;
  }
}

const keepsakeTips: Record<string, string> = {
  "Black Shawl":
    "Open with your hardest single hit, then dash behind enemies for backstabs. If you spend most of the fight shooting from the far side of the room, compare Distant Memory.",
  "Bone Hourglass":
    "Equip it before buying a temporary bonus at the Well of Charon. Check how many encounters you expect before the next boss so your purchase lasts through the fight.",
  "Broken Spearpoint":
    "Choose this if you often take several hits in quick succession. Use the short window after the first hit to get out of danger before the protection expires.",
  "Chthonic Coin Purse":
    "Use it when the extra obols would put a shop purchase within reach. Once you have collected the money, switch to a different keepsake at your next opportunity.",
  "Cosmic Egg":
    "Try this early in a run when you have time to clear a Chaos curse. The Egg saves the health cost of entering a gate, but you still have to deal with the curse.",
  "Distant Memory":
    "Keep space between you and your target. A ranged weapon helps, but shooting at point-blank range wastes the bonus.",
  "Evergreen Acorn":
    "Equip it before a region whose boss costs you most of your health. Avoid small hits early in the fight so you still have protection for heavier attacks.",
  "Harpy Feather Duster":
    "Break urns as you clear rooms. If you need reliable protection for one boss fight, compare the Evergreen Acorn instead.",
  "Lambent Plume":
    "Start early with a weapon that clears groups quickly. Each fast clear adds to the bonus, so plan around keeping the Plume equipped.",
  "Lucky Tooth":
    "Choose this late in a run if you have spent your Death Defiance charges. Save it for a region where another recovery could get you through the boss.",
  "Myrmidon Bracer":
    "Keep enemies in front of you and avoid getting surrounded. If you often take hits while retreating, the Old Spiked Collar gives you a more predictable buffer.",
  "Old Spiked Collar":
    "Use the extra health when you are still learning a region. Compare Lucky Tooth if you are already near the end of a run and need a last recovery.",
  "Pierced Butterfly":
    "Start in the first region and prioritize clean clears over speed. Keep the Butterfly equipped to benefit from the damage you have built up.",
  "Shattered Shackle":
    "Check which of your main moves still lack boons. Filling the Attack slot ends its bonus for Attack, but an empty Special or Cast slot can still benefit.",
  "Skull Earring":
    "Check your health before relying on this damage bonus. If you are spending most rooms above the threshold, a bonus tied to your attack pattern will be more consistent.",
};

export function giftPage(game: Game, id: string): Reference {
  const first = game === "hades1";
  const item = first ? find(visibleGifts, id) : find(giftList, id);
  const provider = "giver" in item ? item.giver : item.provider;
  const parts: Part[] = [];
  if ("effect_values" in item) {
    parts.push({
      heading: "Effect by rank",
      rows: item.effect_values.map((v, i) => ({
        name: i === 3 ? "Heroic" : "Rank " + (i + 1),
        detail: item.name === "Metallic Droplet" ? v + " seconds" : v,
      })),
    });
    if (item.effect_values.length > 3)
      parts.push({
        heading: "How to reach Heroic",
        rows: [
          link(
            "hades2",
            "boons",
            "Cherished Heirloom",
            "Check the Duo requirements for Demeter and Hera to strengthen keepsakes during a run.",
          ),
        ],
      });
  } else {
    parts.push({
      heading: "When to equip it",
      text:
        keepsakeTips[item.name] ??
        `Equip ${item.name} when a boon from ${provider} is the missing piece of your build. Check the requirements below before choosing a boon. Meeting the right god alone does not guarantee a Duo or Legendary offer.`,
    });
  }
  const god = godLinks(game, [provider]).filter((r) => r.name === provider);
  const related = fromGod(game, provider);
  if (god.length || related.length)
    parts.push({
      heading: "More from " + provider,
      rows: [...god, ...related],
    });
  const group = comparisons[game].find((group) => group.includes(item.name));
  const items = first ? visibleGifts : giftList;
  const alternatives = items.filter(
    (g) =>
      g !== item &&
      (group
        ? group.includes(g.name)
        : !comparisons[game].flat().includes(g.name)),
  );
  parts.push({
    heading: "Compare alternatives",
    rows: alternatives.map((g) =>
      link(
        game,
        "keepsakes",
        g.name,
        "giver" in g ? g.effect : effect(g, g.effect_values[0]),
      ),
    ),
  });
  return {
    name: item.name,
    label: "Keepsake · " + provider,
    title: `${item.name} – Hades ${first ? 1 : 2} Keepsake from ${provider}`,
    summary: `${provider} gives you ${item.name} in Hades ${first ? 1 : 2}. ${"giver" in item ? item.effect : "Rank 1 · " + effect(item, item.effect_values[0])}`,
    art: "id" in item ? item.id : item.image_file,
    action: {
      name: "Track keepsake unlocks",
      path:
        "/" +
        game +
        "/keepsakes#keepsake-" +
        (first ? slug(item.name) : encodeURIComponent(item.name)),
    },
    parts,
  };
}
