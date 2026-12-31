import { gods, mirror, weapons } from "../../hades1/catalog.ts";
import { isHiddenRef, maskRef } from "../../hades1/spoilers.ts";
import { hasBoonGuide, type Game } from "../../reference.ts";
import { boonList, visibleBoons, visibleGifts, giftList } from "./index.ts";
import { link, find, type Reference, type Row, type Part } from "./model.ts";
import gods2 from "../../data/gods.json" with { type: "json" };

function boonRow(game: Game, name: string): Row {
  if (game === "hades1") {
    if (isHiddenRef(name)) return { name: maskRef(name, false) };
    if (visibleGifts.some((g) => g.name === name))
      return link(game, "keepsakes", name);
    if (mirror.some((t) => t.name === name))
      return { name, path: "/hades1/mirror", detail: "Mirror of Night" };
    const weapon = weapons.find((w) =>
      w.aspects.some((a) => "Aspect of " + a.name === name),
    );
    if (weapon) return { ...link(game, "weapons", weapon.name), name };
  }
  const b =
    game === "hades1"
      ? visibleBoons.find((b) => b.name === name)
      : boonList.find((b) => b.name === name);
  if (!b) return { name };
  const kind = "kind" in b ? b.kind : b.type;
  const detail = [b.gods.join(" + "), kind === "Other" ? null : kind]
    .filter(Boolean)
    .join(" · ");
  return hasBoonGuide(kind)
    ? link(game, "boons", name, detail)
    : { name, detail, path: `/${game}/boons?q=${encodeURIComponent(name)}` };
}

export function godLinks(game: Game, names: string[]): Row[] {
  const rows: Row[] = [];
  for (const name of names) {
    if (game === "hades1") {
      const god = gods.find((g) => g.name === name);
      if (god) rows.push(link(game, "gods", name, god.effect));
      if (god?.curse)
        rows.push({
          name: god.curse,
          path: "/hades1/curses#curse-" + god.curse,
          detail: name + "’s status curse",
        });
    } else if (Object.hasOwn(gods2, name)) {
      rows.push({
        name,
        path: "/hades2/gods/" + encodeURIComponent(name),
        detail: "Boons and offerings",
      });
      for (const curse of gods2[name as keyof typeof gods2].hades_2?.curses ??
        [])
        rows.push({
          name: curse,
          path: "/hades2/curses#curse-" + encodeURIComponent(curse),
          detail: name + "’s status curse",
        });
    }
    const gift =
      game === "hades1"
        ? visibleGifts.find((g) => g.giver === name)
        : giftList.find((g) => g.provider === name);
    if (gift)
      rows.push(link(game, "keepsakes", gift.name, name + "’s keepsake"));
  }
  return rows;
}

export function fromGod(game: Game, name: string) {
  const items = game === "hades1" ? visibleBoons : boonList;
  return items
    .filter(
      (b) =>
        b.gods.includes(name) && hasBoonGuide("kind" in b ? b.kind : b.type),
    )
    .map((b) => boonRow(game, b.name));
}

export function godPage(id: string): Reference {
  const god = find(gods, id);
  const gift = visibleGifts.find((g) => g.giver === god.name);
  const main = visibleBoons.filter(
    (b) => b.gods.includes(god.name) && !hasBoonGuide(b.kind),
  );
  const rare = fromGod("hades1", god.name);
  return {
    name: god.name,
    title: `Hades 1 ${god.name} – Boons${god.curse ? ", " + god.curse : ""} & Keepsake`,
    summary: `${god.curse ? god.curse + " · " : ""}${god.effect} Compare ${god.name}’s boons and the combinations they unlock in Hades.`,
    label: "Hades · " + (god.name === "Chaos" ? "Primordial" : "Olympian"),
    art: god.id,
    action: {
      name: "Filter boons by " + god.name,
      path: "/hades1/boons?god=" + god.name,
    },
    parts: [
      {
        heading: "Gifts and curses",
        rows: [
          ...(gift
            ? [link("hades1", "keepsakes", gift.name, gift.effect)]
            : []),
          ...(god.curse
            ? [
                {
                  name: god.curse,
                  path: "/hades1/curses#curse-" + god.curse,
                  detail: god.effect,
                },
              ]
            : []),
        ],
      },
      { heading: "Duo and Legendary requirements", rows: rare },
      {
        heading: "Offerings",
        rows: main.map((b) => ({
          ...boonRow("hades1", b.name),
          detail: b.effect,
        })),
      },
    ],
  };
}

function group(
  game: Game,
  index: number,
  options: string[],
  count: number,
): Part {
  return {
    heading: `Group ${index + 1} · ${options.length === count ? "Required" : "Choose " + count}`,
    rows: options.map((n) => boonRow(game, n)),
  };
}

export function boonPage(game: Game, id: string): Reference {
  if (game === "hades1") {
    const b = find(visibleBoons, id);
    const parts: Part[] = [];
    if (b.values.length)
      parts.push({ heading: b.stat || "Effect", text: b.values.join(" / ") });
    parts.push({
      heading: "How to qualify",
      text:
        [b.needs.length > 1 ? "Meet every group below." : "", b.condition]
          .filter(Boolean)
          .join(" ") ||
        "Check the required choices before looking for this boon.",
    });
    b.needs.forEach((g, i) => parts.push(group(game, i, g.options, g.count)));
    if (b.excludes.length)
      parts.push({
        heading: "Conflicts",
        rows: b.excludes.map((n) => boonRow(game, n)),
      });
    if (b.id === "merciful-end")
      parts.push({
        heading: "Build guide",
        rows: [
          {
            name: "Merciful End with the Twin Fists",
            path: "/hades1/guides/merciful-end",
          },
        ],
      });
    parts.push({
      heading: "Gods, curses and keepsakes",
      rows: godLinks(game, b.gods),
    });
    return {
      name: b.name,
      title: `${b.name} – Hades 1 ${b.kind} Boon Requirements`,
      label: b.gods.join(" + ") + " · " + b.kind,
      summary: `${b.effect.replace(/\.$/, "")}. Check the requirements for this ${b.kind} boon from ${b.gods.join(" and ")} in Hades.`,
      art: b.id,
      action: {
        name: "Find in build planner",
        path: "/hades1/boons?q=" + encodeURIComponent(b.name),
      },
      parts,
    };
  }
  const b = find(boonList, id);
  const prereq = b.prerequisites;
  const parts: Part[] = [];
  const effects = Object.entries(b.rarities_effect)
    .filter(([, v]) => v)
    .map(([key, value]) =>
      key === b.type?.toLowerCase() ? value : key + " " + value,
    );
  if (effects.length)
    parts.push({
      heading: b.effect?.replace(/:$/, "") || "Effect",
      text: effects.join(" / "),
    });
  if (prereq && "boons" in prereq) {
    parts.push({
      heading: "How to qualify",
      text: "Choose one boon from each group. Follow a boon to check its own prerequisites.",
    });
    prereq.boons.forEach((options, i) =>
      parts.push(group(game, i, options, 1)),
    );
  } else if (prereq && "condition" in prereq) {
    parts.push({ heading: "Required for an offer", text: prereq.condition });
  } else if (prereq) {
    const all = "satisfy_all" in prereq;
    const req = all ? prereq.satisfy_all : prereq.satisfy_one;
    parts.push({
      heading: "Elements for an offer",
      text:
        req
          .map((r) => r.amount + " " + r.element)
          .join(all ? " and " : " or ") +
        ". The effect above shows when the Infusion takes effect.",
    });
    const sources = boonList.filter(
      (x) => req.some((r) => x.element === r.element) && x.is_core,
    );
    parts.push({
      heading: "Core boons with these elements",
      rows: sources.map((x) => ({
        ...boonRow(game, x.name),
        detail: x.gods.join(" + ") + " · " + x.element,
      })),
    });
  }
  parts.push({
    heading: "Gods, curses and keepsakes",
    rows: godLinks(game, b.gods),
  });
  if (b.gods.includes("Chaos")) {
    parts.push({
      heading: "Plan around the curse",
      text: "A Chaos offer pairs a temporary restriction with a later reward. Check the cost of the curse against the moves you rely on before committing.",
      rows: fromGod(game, "Chaos").filter((row) => row.name !== b.name),
    });
  }
  const effect =
    b.name === "Chant"
      ? "After the curse expires, your Ω Moves deal more damage for each Aether you have."
      : b.description
          .replaceAll("Death_Defiance_Icon Death Defiance", "Death Defiance")
          .replaceAll("Arrow_Up_Icon Lv.", "levels")
          .replaceAll("( if possible )", "(if possible)")
          .replaceAll("Afterward,", "After the curse expires,")
          .replace(/(\w+?)_(Element_)?Icon/g, (_, key: string) =>
            key.replaceAll("_", " "),
          );
  return {
    name: b.name,
    title: `${b.name} – Hades 2 ${b.type} Boon Requirements`,
    label: b.gods.join(" + ") + " · " + b.type,
    summary: effect,
    art: b.image_path.includes("/")
      ? b.image_path
      : (b.gods.length > 1 ? "shared_boons" : b.gods[0]) + "/" + b.image_path,
    action: {
      name: "View in boon finder",
      path: "/hades2/boons?q=" + encodeURIComponent(b.name),
    },
    parts,
  };
}
