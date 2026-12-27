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
  activeMirrorTalents,
  boonConflict,
  equipmentConflict,
  plannedRequirements,
  missingRequirements,
  fresh,
  encode,
  decode,
  cost,
  presets,
  compatible,
} from "#lib/hades1/plan.ts";
import { isHiddenAspect, isHiddenBoon, maskRef } from "#lib/hades1/spoilers.ts";

test("switch sections without carrying game-specific configuration", () => {
  expect(switchGame("/hades2/cards")).toBe("/hades1");
  expect(switchGame("/hades1/pact")).toBe("/hades2");
  expect(switchGame("/hades2/gods/Zeus")).toBe("/hades1/gods?god=Zeus");
  expect(switchGame("/hades1/gods/Zeus")).toBe("/hades2/gods/Zeus");
  expect(switchGame("/hades2/gods/Hephaestus")).toBe("/hades1/gods");
  expect(switchGame("/hades2/boons")).toBe("/hades1/boons");
  expect(switchGame("/unknown/path")).toBe("/hades1");
});

test("prerequisite groups are reachable and point to known entries", () => {
  const names = new Set(
    [...boons, ...gifts, ...mirror]
      .map((x) => x.name)
      .concat(
        weapons.flatMap((w) => w.aspects.map((a) => `Aspect of ${a.name}`)),
      ),
  );
  expect(boons.filter((b) => b.kind === "Duo")).toHaveLength(28);
  for (const b of boons) {
    expect(b.gods.every((god) => gods.some((g) => g.name === god))).toBe(true);
    for (const group of b.needs) {
      expect(group.options.length).toBeGreaterThanOrEqual(group.count);
      for (const option of group.options) {
        expect(names.has(option), option).toBe(true);
        expect(b.excludes, `${b.name}: ${option}`).not.toContain(option);
      }
    }
  }
  expect(reverse.get("Divine Dash")).not.toContain("Merciful End");
  expect(reverse.get("Divine Strike")).toContain("Merciful End");
  const smolderingAir = boons.find((b) => b.id === "smoldering-air")!;
  expect(smolderingAir.excludes).toContain("Sigil of the Dead");
  expect(smolderingAir.needs.flatMap((g) => g.options)).not.toContain(
    "Sigil of the Dead",
  );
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

test("Routine Inspection disables 3 Mirror rows per rank from the bottom", () => {
  const plan = fresh();
  expect(activeMirrorTalents(plan)).toHaveLength(12);
  plan.ranks["routine-inspection"] = 1;
  expect(activeMirrorTalents(plan)).toHaveLength(9);
  expect(activeMirrorTalents(plan).every((t) => t.row <= 9)).toBe(true);
  plan.ranks["routine-inspection"] = 4;
  expect(activeMirrorTalents(plan)).toHaveLength(0);
});

test("spoiler helpers mask hidden aspects, keepsakes, and exclusive boons", () => {
  expect(isHiddenAspect("aegis", "Beowulf")).toBe(true);
  expect(isHiddenAspect("exagryph", "Lucifer")).toBe(true);
  expect(isHiddenAspect("stygius", "Zagreus")).toBe(false);
  expect(maskRef("Aspect of Beowulf", false)).toBe(
    "Hidden Shield of Chaos aspect",
  );
  expect(maskRef("Aspect of Lucifer", false)).toContain("Hidden");
  expect(maskRef("Sigil of the Dead", false)).toBe("Hidden keepsake");
  expect(maskRef("Sigil of the Dead", true)).toBe("Sigil of the Dead");
  const flare = boons.find((b) => b.name === "Phalanx Flare")!;
  expect(isHiddenBoon(flare)).toBe(true);
});

test("aspect restrictions, conflicts, and strict versioned build decoding", () => {
  const plan = fresh();
  const hammer = hammers.find((x) => x.name === "Greater Consecration")!;
  expect(compatible(hammer, "Zagreus")).toBe(false);
  expect(compatible(hammer, "")).toBe(false);
  expect(compatible(hammer, "Arthur")).toBe(true);

  plan.weapon = hammer.weapon;
  plan.aspect = "Arthur";
  plan.hammers.push(hammer.id);
  plan.ranks = presets[32];
  plan.green = [1, 4];
  plan.boons = ["divine-strike"];
  expect(decode(encode(plan))).toEqual(plan);

  // Reject malformed / legacy / corrupted tokens
  expect(decode("")).toBeNull();
  expect(decode("!")).toBeNull();
  expect(decode("bad")).toBeNull();
  expect(decode("2.bad")).toBeNull();
  expect(decode("1.damaged")).toBeNull();
  const validToken = encode(plan);
  expect(validToken.length).toBeLessThan(16);
  // Flipping the checksum char must invalidate the token
  const flippedChar = validToken.endsWith("A") ? "B" : "A";
  expect(decode(validToken.slice(0, -1) + flippedChar)).toBeNull();
  // Truncating a token must invalidate it
  expect(decode(validToken.slice(0, -1))).toBeNull();

  // Compact encoding check for empty & full builds
  expect(encode(fresh()).length).toBeLessThanOrEqual(3);
  expect(decode(encode(fresh()))).toEqual(fresh());

  // Dense Mirror + custom Pact + multiple boons round-trip (mask mode)
  const denseMirror = {
    ...fresh(),
    green: [1, 3, 5, 7, 9, 11],
    ranks: Object.fromEntries(mirror.map((m) => [m.id, m.costs.length])),
  };
  expect(decode(encode(denseMirror))).toEqual(denseMirror);
  const customPact = {
    ...fresh(),
    ranks: Object.fromEntries(pact.map((p) => [p.id, 1])),
  };
  expect(decode(encode(customPact))).toEqual(customPact);
  const bigBoons = {
    ...fresh(),
    weapon: "stygius",
    aspect: "Arthur",
    level: 5,
    keepsake: "lucky-tooth",
    companion: "companion-battie",
    boons: [
      "merciful-end",
      "curse-of-agony",
      "divine-flourish",
      "athenas-aid",
      "divine-dash",
    ],
    hammers: ["shadow-slash", "double-edge"],
    green: [1, 3, 5, 8],
    ranks: {
      ...presets[32],
      "shadow-presence": 5,
      "death-defiance": 3,
      "greater-reflex": 1,
      "boiling-blood": 5,
      "privileged-status": 2,
      "fated-persuasion": 4,
    },
  };
  const bigToken = encode(bigBoons);
  expect(bigToken.length).toBeLessThan(30);
  const bigDecoded = decode(bigToken)!;
  expect(bigDecoded.weapon).toBe(bigBoons.weapon);
  expect(bigDecoded.aspect).toBe(bigBoons.aspect);
  expect(bigDecoded.level).toBe(bigBoons.level);
  expect(bigDecoded.keepsake).toBe(bigBoons.keepsake);
  expect(bigDecoded.companion).toBe(bigBoons.companion);
  expect(bigDecoded.green).toEqual(bigBoons.green);
  expect(bigDecoded.ranks).toEqual(bigBoons.ranks);
  expect([...bigDecoded.boons].sort()).toEqual([...bigBoons.boons].sort());
  expect([...bigDecoded.hammers].sort()).toEqual([...bigBoons.hammers].sort());

  // Reject invalid aspect, empty aspect with hidden hammer, level bounds, green bounds
  expect(decode(encode({ ...plan, aspect: "Nemesis" }))).toBeNull();
  expect(decode(encode({ ...plan, aspect: "" }))).toBeNull();
  expect(decode(encode({ ...plan, level: 6 }))).toBeNull();
  expect(decode(encode({ ...fresh(), level: 2 }))).toBeNull();
  expect(decode(encode({ ...plan, green: [0] }))).toBeNull();
  expect(decode(encode({ ...plan, green: [1, 1] }))).toBeNull();
  expect(decode(encode({ ...plan, ranks: { "hard-labor": 7 } }))).toBeNull();
  expect(decode(encode({ ...plan, ranks: { unknown: 1 } }))).toBeNull();
  expect(decode(encode({ ...plan, boons: ["missing-boon"] }))).toBeNull();
  expect(decode(encode({ ...plan, keepsake: "not-a-keepsake" }))).toBeNull();

  // Reject duplicate core boon slots
  const twoAttacks = {
    ...fresh(),
    boons: ["divine-strike", "lightning-strike"],
  };
  expect(decode(encode(twoAttacks))).toBeNull();

  // Reject boon conflicting with equipped aspect
  const phalanxShot = boons.find((b) => b.name === "Phalanx Shot")!;
  const beowulfConflict = {
    ...fresh(),
    weapon: "aegis",
    aspect: "Beowulf",
    boons: [phalanxShot.id],
  };
  expect(boonConflict(phalanxShot, beowulfConflict)).toBe("Aspect of Beowulf");
  expect(decode(encode(beowulfConflict))).toBeNull();

  // Reject conflicting hammers
  const conflictingPair = hammers.find((h) => h.conflicts.length > 0)!;
  const conflictOther = hammers.find(
    (h) =>
      h.weapon === conflictingPair.weapon &&
      conflictingPair.conflicts.includes(h.name),
  )!;
  const badHammers = {
    ...fresh(),
    weapon: conflictingPair.weapon,
    aspect: "Zagreus",
    hammers: [conflictingPair.id, conflictOther.id],
  };
  expect(decode(encode(badHammers))).toBeNull();
});

test("changing equipment cannot strand an incompatible cast or keepsake", () => {
  for (const [name, change] of [
    ["Phalanx Flare", { weapon: "stygius", aspect: "Zagreus" }],
    ["Phalanx Shot", { weapon: "aegis", aspect: "Beowulf" }],
    ["Smoldering Air", { keepsake: "sigil-of-the-dead" }],
  ] as const) {
    const boon = boons.find((b) => b.name === name)!;
    const plan = { ...fresh(), boons: [boon.id] };
    expect(equipmentConflict(plan, change)).toBe(name);
    expect(boonConflict(boon, { ...fresh(), ...change })).toBeTruthy();
    expect(decode(encode({ ...plan, ...change }))).toBeNull();
  }
  expect(maskRef("Phalanx Flare", false)).toBe("Hidden boon");
  expect(maskRef("Greater Consecration", false)).toBe("Hidden aspect upgrade");
});

test("Hera loads Trippy Flare and keeps its Duo prerequisites and conflicts", () => {
  const flare = boons.find((b) => b.name === "Trippy Flare")!;
  const plan = { ...fresh(), weapon: "coronacht", aspect: "Hera" };
  expect(isHiddenBoon(flare)).toBe(false);
  expect(boonConflict(flare, plan)).toBeNull();
  expect(
    boonConflict(
      boons.find((b) => b.name === "Trippy Shot")!,
      plan,
    ),
  ).toBe("Aspect of Hera");
  plan.boons.push(flare.id);
  expect(reverse.get(flare.name)).toContain("Scintillating Feast");
  expect(
    boonConflict(
      boons.find((b) => b.name === "Quick Reload")!,
      plan,
    ),
  ).toBe(flare.name);
});

test("Routine Inspection uses the red side for offers but grants no talent benefits", () => {
  const boon = boons.find((b) => b.name === "Assault")!;
  const plan = fresh();
  expect(boonConflict(boon, plan)).toBe("Shadow Presence");
  plan.green = [1];
  expect(boonConflict(boon, plan)).toBeNull();
  plan.ranks["routine-inspection"] = 4;
  expect(boonConflict(boon, plan)).toBe("Shadow Presence");
  expect(activeMirrorTalents(plan)).toHaveLength(0);
});

test("planned prerequisites count alternatives once and respect every group", () => {
  const target = boons.find((x) => x.name === "Merciful End")!;
  const plan = fresh();
  plan.boons = [target.id, "curse-of-agony"];
  expect(missingRequirements(target, plannedRequirements(plan))).toEqual([
    { remaining: 1, choices: ["Divine Strike", "Divine Flourish"] },
  ]);
  expect(
    boonConflict(
      boons.find((x) => x.name === "Divine Strike")!,
      plan,
    ),
  ).toBe("Curse of Agony");
  plan.boons.push("divine-flourish");
  expect(missingRequirements(target, plannedRequirements(plan))).toEqual([]);
  const legendary = boons.find((x) => x.name === "Fully Loaded")!;
  const options = legendary.needs[0].options;
  expect(
    missingRequirements(legendary, new Set([options[0]]))[0].remaining,
  ).toBe(1);
  expect(missingRequirements(legendary, new Set(options.slice(0, 2)))).toEqual(
    [],
  );
});

test("equipment and Mirror selections count towards goals", () => {
  const plan = {
    ...fresh(),
    weapon: "aegis",
    aspect: "Beowulf",
    keepsake: "lambent-plume",
  };
  const planned = plannedRequirements(plan);
  expect(planned.has("Lambent Plume")).toBe(true);
  expect(planned.has("Aspect of Beowulf")).toBe(true);
  expect(planned.has("Infernal Soul")).toBe(true);
  plan.green = [6];
  expect(plannedRequirements(plan).has("Infernal Soul")).toBe(false);
  plan.ranks["routine-inspection"] = 3;
  expect(plannedRequirements(plan).has("Infernal Soul")).toBe(true);
  expect(plannedRequirements(plan).has("Stygian Soul")).toBe(false);
});

test("older builds with new conflicts remain editable but invalid IDs and duplicate slots stay invalid", () => {
  const plan = {
    ...fresh(),
    weapon: "aegis",
    aspect: "Beowulf",
    boons: ["phalanx-shot"],
  };
  const options = { allowLegacyConflicts: true };
  expect(decode(encode(plan))).toBeNull();
  expect(decode(encode(plan), options)).toEqual(plan);
  for (const ids of [["unknown"], ["divine-strike", "lightning-strike"]])
    expect(decode(encode({ ...plan, boons: ids }), options)).toBeNull();
});
