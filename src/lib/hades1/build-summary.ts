import { curseTheme } from "./curse-theme.ts";
import {
  boons,
  gifts,
  gods,
  hammers,
  mirror,
  pact,
  weapons,
} from "./catalog.ts";
import { activeMirrorTalents, cost, type Plan } from "./plan.ts";
import { isHiddenAspect, isHiddenBoon, maskRef } from "./spoilers.ts";

export function summarizeBuild(plan: Plan, spoilers: boolean) {
  const selectedWeapon = weapons.find((w) => w.id === plan.weapon);
  const selectedAspect = selectedWeapon?.aspects.find(
    (a) => a.name === plan.aspect,
  );
  const titanBloodCost = selectedAspect
    ? selectedAspect.costs.slice(0, plan.level).reduce((a, b) => a + b, 0)
    : 0;
  const lockedRows = 3 * (plan.ranks["routine-inspection"] ?? 0);

  const weaponLabel = !selectedWeapon
    ? ""
    : !plan.aspect
      ? selectedWeapon.name
      : `${selectedWeapon.name} · ${
          !spoilers && isHiddenAspect(selectedWeapon.id, plan.aspect)
            ? "Hidden aspect"
            : `Aspect of ${plan.aspect}`
        } (Rank ${plan.level}, ${titanBloodCost} Titan Blood)`;

  const keepsakeItem = gifts.find((x) => x.id === plan.keepsake);
  const keepsakeLine = keepsakeItem
    ? `Keepsake: ${maskRef(keepsakeItem.name, spoilers)}`
    : "";

  const companionItem = gifts.find((x) => x.id === plan.companion);
  const companionLine = companionItem
    ? `Companion: ${maskRef(companionItem.name, spoilers)}`
    : "";

  const chosenHammers = hammers.filter((x) => plan.hammers.includes(x.id));
  const hammerLines = chosenHammers.map((x) => maskRef(x.name, spoilers));

  const chosenBoons = boons.filter((x) => plan.boons.includes(x.id));
  const boonLines = chosenBoons.map((x) =>
    x.kind === "Duo"
      ? `${maskRef(x.name, spoilers)} (${x.gods.join(" × ")})`
      : maskRef(x.name, spoilers),
  );

  const visiblePlanned = chosenBoons.filter(
    (b) => spoilers || !isHiddenBoon(b),
  );
  const coveredCurses = gods
    .filter((g) => g.curse)
    .filter((g) => {
      const needle = g.curse.toLowerCase();
      return visiblePlanned.some(
        (b) =>
          b.gods.includes(g.name) &&
          `${b.name} ${b.effect} ${b.stat}`.toLowerCase().includes(needle),
      );
    })
    .map((g) => ({
      curse: g.curse,
      color: curseTheme(g.curse).text,
    }));

  const activeMirrorEntries = activeMirrorTalents(plan).filter(
    (x) => plan.ranks[x.id],
  );
  const activeMirrorLines = activeMirrorEntries.map(
    (x) => `${x.name} ${plan.ranks[x.id]}`,
  );

  const disabledMirrorEntries = mirror.filter(
    (x) =>
      x.side === Number(plan.green.includes(x.row)) &&
      plan.ranks[x.id] &&
      x.row > 12 - lockedRows,
  );
  const disabledMirrorCount = disabledMirrorEntries.length;

  const pactEntries = pact.filter((x) => plan.ranks[x.id]);
  const pactLines = pactEntries.map(
    (x) => `${x.name} ${plan.ranks[x.id]} (+${cost([x], plan.ranks)} Heat)`,
  );

  const heatTotal = cost(pact, plan.ranks);
  const darknessTotal = cost(mirror, plan.ranks);

  const lines = [
    `Hades · ${heatTotal} Heat · ${darknessTotal.toLocaleString("en-US")} Darkness`,
    ...(weaponLabel ? [weaponLabel] : []),
    ...(keepsakeLine ? [keepsakeLine] : []),
    ...(companionLine ? [companionLine] : []),
    ...hammerLines.map((h) => `Hammer: ${h}`),
    ...boonLines.map((b) => `Boon: ${b}`),
    ...activeMirrorLines.map((m) => `Mirror: ${m}`),
    ...(disabledMirrorCount
      ? [
          `${disabledMirrorCount} invested Mirror talent${disabledMirrorCount === 1 ? "" : "s"} disabled by Routine Inspection`,
        ]
      : []),
    ...pactLines.map((p) => `Pact: ${p}`),
  ];

  return {
    selectedWeapon,
    selectedAspect,
    titanBloodCost,
    lockedRows,
    weaponLabel,
    keepsakeItem,
    keepsakeLine,
    companionItem,
    companionLine,
    chosenHammers,
    hammerLines,
    chosenBoons,
    boonLines,
    coveredCurses,
    activeMirrorEntries,
    disabledMirrorEntries,
    disabledMirrorCount,
    pactEntries,
    heatTotal,
    darknessTotal,
    lines,
  };
}
