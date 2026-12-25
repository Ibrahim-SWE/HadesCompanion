import { expect, test } from "vitest";
import { switchGame } from "#lib/games.ts";
import {
  boons,
  weapons,
  mirror,
  pact,
  hammers,
  reverse,
  gifts,
  gods,
} from "#lib/hades1/catalog.ts";
import {
  fresh,
  encode,
  decode,
  cost,
  presets,
  compatible,
} from "#lib/hades1/plan.ts";

test("switch sections without carrying game-specific configuration", () => {
  expect(switchGame("/hades2/cards")).toBe("/hades1");
  expect(switchGame("/hades1/pact")).toBe("/hades2");
  expect(switchGame("/hades2/gods/Zeus")).toBe("/hades1/gods?god=Zeus");
  expect(switchGame("/hades2/boons")).toBe("/hades1/boons");
});
test("prerequisite groups are reachable and point to known entries", () => {
  const names = new Set(
    [...boons, ...gifts, ...mirror]
      .map((x) => x.name)
      .concat("Aspect of Beowulf"),
  );
  expect(boons.filter((b) => b.kind === "Duo")).toHaveLength(28);
  for (const b of boons) {
    expect(b.gods.every((god) => gods.some((g) => g.name === god))).toBe(true);
    for (const group of b.needs) {
      expect(group.options.length).toBeGreaterThanOrEqual(group.count);
      for (const option of group.options)
        expect(names.has(option), option).toBe(true);
    }
  }
  expect(reverse.get("Divine Dash")).not.toContain("Merciful End");
  expect(reverse.get("Divine Strike")).toContain("Merciful End");
});
test("all normal Heat presets and both Mirror sides total correctly", () => {
  for (const [n, r] of Object.entries(presets))
    expect(cost(pact, r)).toBe(Number(n));
  for (const [items, total] of [
    [pact, 63],
    [mirror, 35365],
  ] as const)
    expect(
      cost(items, Object.fromEntries(items.map((x) => [x.id, x.costs.length]))),
    ).toBe(total);
  expect(
    weapons
      .flatMap((w) => w.aspects)
      .flatMap((a) => a.costs)
      .reduce((a, b) => a + b, 0),
  ).toBe(306);
});
test("aspect restrictions and versioned builds", () => {
  const plan = fresh();
  const hammer = hammers.find((x) => x.name === "Greater Consecration")!;
  expect(compatible(hammer, "Zagreus")).toBe(false);
  plan.weapon = hammer.weapon;
  plan.aspect = "Arthur";
  plan.hammers.push(hammer.id);
  plan.ranks = presets[32];
  plan.green = [1, 4];
  plan.boons = ["divine-strike"];
  expect(decode(encode(plan))).toEqual(plan);
  expect(decode("2.bad")).toBeNull();
  expect(decode(encode({ ...plan, aspect: "Nemesis" }))).toBeNull();
  expect(decode(encode({ ...plan, ranks: { "hard-labor": 7 } }))).toBeNull();
});
