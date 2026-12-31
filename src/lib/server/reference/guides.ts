import { cost, encode, fresh, presets } from "../../hades1/plan.ts";
import { pact } from "../../hades1/catalog.ts";
import { link, type Reference } from "./model.ts";
import { deck } from "./cards.ts";
import { cardList } from "./index.ts";

function heat(): Reference {
  const ranks = presets[32];
  const total = cost(pact, ranks);
  if (total !== 32) throw new Error("Check the 32 Heat example");
  return {
    name: "A 32 Heat Pact for Zagreus",
    title: "Hades 1 – 32 Heat Pact of Punishment Build",
    label: "Pact of Punishment · Build guide",
    summary:
      "Keep your Mirror talents and stop at Extreme Measures 3. This 32 Heat setup asks you to fight faster enemies on a five-minute clock per region.",
    action: {
      name: "Preview this 32 Heat Pact",
      path: "/hades1/pact?build=" + encode({ ...fresh(), ranks }),
    },
    parts: [
      {
        heading: "Practice the clock first",
        text: "Run Tight Deadline at rank 3 with your usual weapon before adding the other conditions. If you consistently finish a region with seconds to spare, try a more forgiving clock before you add enemy speed.",
      },
      {
        heading: "Where the 32 Heat comes from",
        rows: pact
          .filter((p) => ranks[p.id])
          .map((p) => ({
            name: p.name + " · Rank " + ranks[p.id],
            detail: cost([p], ranks) + " Heat",
          })),
      },
      {
        heading: "Trade time for tougher rooms",
        text: "Dropping Tight Deadline from rank 3 to 2 frees two minutes per region and removes 3 Heat. One alternative is to add three ranks of Hard Labor. Keep the timer instead if most of your failed attempts end with a big hit.",
        rows: [
          { name: "Adjust your Pact", path: "/hades1/pact" },
          { name: "Check Mirror talents", path: "/hades1/mirror" },
        ],
      },
      {
        heading: "Plan for Underworld Customs",
        text: "Keep a spare boon you can afford to sell. Before leaving a region, check which of your choices are still needed to qualify for your target Duo. A damage bonus that looks expendable may be your only route to it.",
        rows: [{ name: "Check prerequisite groups", path: "/hades1/boons" }],
      },
    ],
  };
}

function fists(): Reference {
  const plan = {
    ...fresh(),
    weapon: "malphon",
    keepsake: "blood-filled-vial",
    boons: ["curse-of-agony", "divine-flourish", "divine-dash", "merciful-end"],
  };
  return {
    name: "Merciful End with the Twin Fists",
    title: "Hades 1 Merciful End Build – Ares & Athena with Twin Fists",
    label: "Hades · Build guide",
    summary:
      "Use your Attack to apply Doom, then trigger it immediately with Deflect. The Twin Fists keep both actions within close range.",
    action: {
      name: "Preview the Fists build",
      path: "/hades1/build?build=" + encode(plan),
    },
    parts: [
      {
        heading: "Start with Ares",
        text: "Equip the Blood-filled Vial and aim for Curse of Agony. Put Doom on your Attack so you can reapply it as you return to a foe. Leave your Special open for Athena.",
        rows: [
          link("hades1", "weapons", "Twin Fists"),
          link("hades1", "keepsakes", "Blood-filled Vial"),
        ],
      },
      {
        heading: "Secure the second requirement",
        text: "Take Divine Flourish from Athena. Divine Dash is useful once the Duo is active, but it does not qualify you for Merciful End. If you find Athena first, take her Special and look for Ares next.",
        rows: [
          link("hades1", "keepsakes", "Owl Pendant"),
          link(
            "hades1",
            "boons",
            "Merciful End",
            "Check both qualifying groups",
          ),
        ],
      },
      {
        heading: "Change your rhythm when the Duo appears",
        text: "Hit once to apply Doom, then connect with your Deflecting Special. With Divine Dash, try dashing through the target after an Attack and immediately turning back for the next hit. If the Duo never appears, let Doom resolve while you reposition.",
        rows: [
          link("hades1", "gods", "Ares"),
          link("hades1", "gods", "Athena"),
        ],
      },
    ],
  };
}

function arcana(): Reference {
  const builds = [
    {
      name: "Stay alive in a Cast",
      cards: [
        "Death",
        "Persistence",
        "The Furies",
        "The Wayward Son",
        "The Sorceress",
      ],
      text: "Death gives you a recovery option and Persistence raises your starting reserves. Place your Cast where enemies will stop, then attack inside it for The Furies. Pick this setup if small hits are ending your runs before the Guardian.",
    },
    {
      name: "Spend Magick early",
      cards: ["The Unseen", "The Huntress", "The Sorceress", "The Furies"],
      text: "Open with an Ω Move to spend Magick, then switch to Attacks or Specials. The Huntress needs you below full Magick. If The Unseen fills your bar before you land a hit, alternate Ω Moves and normal hits more frequently.",
    },
  ];
  return {
    name: "Two Arcana builds for 10 Grasp",
    title: "Hades 2 – Two 10 Grasp Arcana Builds for Melinoë",
    label: "Hades II · Build guide",
    summary:
      "Choose between recovery and sustained damage with the same Grasp budget. Both setups assume you have unlocked the listed cards. Open either one to try substitutions.",
    action: { name: "Open the Arcana planner", path: "/hades2/cards" },
    parts: builds.map((b) => {
      const d = deck(b.cards, 10);
      return {
        heading: b.name,
        text: b.text,
        rows: [
          ...b.cards.map((n) =>
            link(
              "hades2",
              "cards",
              n,
              cardList.find((c) => c.key === n)!.graspCost + " Grasp",
            ),
          ),
          {
            name: `Try this ${d.used} Grasp build`,
            path: d.path,
            detail: d.awakened.length
              ? "Awakens " + d.awakened.join(", ")
              : "No automatic Awakenings",
          },
        ],
      };
    }),
  };
}
export function guidePage(id: string): Reference {
  switch (id) {
    case "32-heat":
      return heat();
    case "merciful-end":
      return fists();
    case "10-grasp":
      return arcana();
    default:
      throw new Error("Missing build guide " + id);
  }
}
