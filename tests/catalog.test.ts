import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { checkGameNames, displayNames } from "../scripts/game-names.ts";
import {
  assertHttpsUrl,
  diffCatalogReleases,
  digestCatalogRows,
  verifyHades1,
  verifyCatalogRows,
  HADES2_SECTIONS,
  type CatalogRow,
} from "../scripts/catalog-lib.ts";
import boons from "#lib/data/hades1/boons.json";
import gods from "#lib/data/hades1/gods.json";
import hammers from "#lib/data/hades1/hammers.json";
import keepsakes from "#lib/data/hades1/keepsakes.json";
import mirror from "#lib/data/hades1/mirror.json";
import pact from "#lib/data/hades1/pact.json";
import weapons from "#lib/data/hades1/weapons.json";

function buildHades1Rows(): CatalogRow[] {
  const map: Record<string, Record<string, unknown>> = {
    boons,
    gods,
    hammers,
    keepsakes,
    mirror,
    pact,
    weapons,
  };
  return Object.entries(map).flatMap(([section, records]) =>
    Object.entries(records).map(([slug, value], position) => ({
      game: 1,
      section,
      slug,
      position,
      payload: JSON.stringify(value),
      source: "https://justgameguides.com/game/hades/",
    })),
  );
}

test("current Hades I catalog passes full validation", () => {
  expect(() => verifyHades1(buildHades1Rows())).not.toThrow();
});

test("invalid offer conditions are rejected before publication", () => {
  const rows = buildHades1Rows();
  const row = rows.find((row) => row.section === "boons")!;
  row.payload = JSON.stringify({ ...JSON.parse(row.payload), condition: " " });
  expect(() => verifyHades1(rows)).toThrow(/Invalid offer condition/);
});

test("the installed name check separates games and checks nested display names", () => {
  const row = {
    ...buildHades1Rows()[0],
    section: "weapons",
    slug: "stable-id",
    payload: JSON.stringify({ name: "Arm", aspects: [{ name: "Hero" }] }),
  };
  const text = `DisplayName = "{#Bold}Arm{#PreviousFormat}"
    /*
      DisplayName = "Aspect of Hero"
    */`;
  const complete = displayNames(text + '\nDisplayName = "Aspect of Hero"');
  expect(checkGameNames([row], () => complete)).toBe(2);
  expect(() =>
    checkGameNames([row], (game) =>
      game === 1 ? displayNames(text) : complete,
    ),
  ).toThrow(/hades1\/weapons\/stable-id — Aspect of Hero/);
});

test("verifyHades1 catches contradictory prerequisite and exclusion", () => {
  const rows = buildHades1Rows();
  const idx = rows.findIndex(
    (r) => r.section === "boons" && r.slug === "smoldering-air",
  );
  const broken = JSON.parse(rows[idx].payload);
  broken.needs[2].options.push("Sigil of the Dead");
  rows[idx] = { ...rows[idx], payload: JSON.stringify(broken) };
  expect(() => verifyHades1(rows)).toThrow(/Contradictory/);
});

test("verifyHades1 catches asymmetric hammer conflicts", () => {
  const rows = buildHades1Rows();
  const idx = rows.findIndex(
    (r) =>
      r.section === "hammers" &&
      (JSON.parse(r.payload).conflicts as string[]).length > 0,
  );
  const broken = JSON.parse(rows[idx].payload);
  broken.conflicts = [];
  rows[idx] = { ...rows[idx], payload: JSON.stringify(broken) };
  expect(() => verifyHades1(rows)).toThrow(/Asymmetric hammer conflict/);
});

test("assertHttpsUrl, digestCatalogRows, and diffCatalogReleases behave deterministically", () => {
  expect(() => assertHttpsUrl("https://", "bad")).toThrow();
  expect(() => assertHttpsUrl("http://example.com", "http")).toThrow();
  expect(() => assertHttpsUrl("https://example.com/a", "ok")).not.toThrow();

  const a: CatalogRow[] = [
    {
      game: 1,
      section: "gods",
      slug: "zeus",
      position: 0,
      payload: '{"name":"Zeus"}',
      source: "https://example.com",
    },
  ];
  const b: CatalogRow[] = [
    {
      game: 1,
      section: "gods",
      slug: "zeus",
      position: 0,
      payload: '{"name":"Zeus","updated":true}',
      source: "https://example.com",
    },
    {
      game: 1,
      section: "gods",
      slug: "ares",
      position: 1,
      payload: '{"name":"Ares"}',
      source: "https://example.com",
    },
  ];
  expect(digestCatalogRows(a)).toHaveLength(24);
  expect(digestCatalogRows(a)).not.toBe(digestCatalogRows(b));
  expect(diffCatalogReleases(a, b)).toEqual({
    added: ["1:gods:ares"],
    removed: [],
    changed: ["1:gods:zeus"],
  });
});

test.each([
  ["boons", "needs"],
  ["boons", "values"],
  ["boons", "excludes"],
  ["hammers", "conflicts"],
  ["hammers", "requires"],
  ["hammers", "excludes"],
])("reject missing %s.%s before hydration", (section, field) => {
  const rows = buildHades1Rows();
  const row = rows.find((r) => r.section === section)!;
  const entry = JSON.parse(row.payload);
  delete entry[field];
  row.payload = JSON.stringify(entry);
  expect(() => verifyHades1(rows)).toThrow(new RegExp(field));
});

test("reject a boon that requires itself", () => {
  const rows = buildHades1Rows();
  const row = rows.find((r) => r.section === "boons")!;
  const boon = JSON.parse(row.payload);
  boon.needs = [{ count: 1, options: [boon.name] }];
  row.payload = JSON.stringify(boon);
  expect(() => verifyHades1(rows)).toThrow(/requires itself/);
});

function buildHades2Rows(): CatalogRow[] {
  return HADES2_SECTIONS.flatMap((section) => {
    const path = section === "gods" ? "gods" : "hades2/" + section;
    const entries = JSON.parse(
      readFileSync(`src/lib/data/${path}.json`, "utf8"),
    );
    return Object.entries(entries).map(([slug, value], position) => ({
      game: 2,
      slug,
      position,
      section,
      payload: JSON.stringify(value),
      source: "https://example.com/",
    }));
  });
}

test("protect Arcana link positions and validate god curse references", () => {
  const rows = buildHades2Rows();
  verifyCatalogRows(rows);
  const [a, b] = rows.filter((r) => r.section === "arcana_cards");
  [a.position, b.position] = [b.position, a.position];
  expect(() => verifyCatalogRows(rows)).toThrow(/Arcana card order/);
  [a.position, b.position] = [b.position, a.position];
  const god = rows.find((r) => r.section === "gods")!;
  const data = JSON.parse(god.payload);
  data.hades_2.curses.push("missing");
  god.payload = JSON.stringify(data);
  expect(() => verifyCatalogRows(rows)).toThrow(/Unknown curse/);
});

test("a god cannot link to a missing Hades II keepsake", () => {
  const rows = buildHades2Rows();
  const god = rows.find((r) => r.section === "gods")!;
  const data = JSON.parse(god.payload);
  data.hades_2.keepsake = "Missing gift";
  god.payload = JSON.stringify(data);
  expect(() => verifyCatalogRows(rows)).toThrow(/Unknown keepsake/);
});

test.each(["self", "empty", "duplicate"])(
  "reject invalid Hades II prerequisite groups (%s)",
  (kind) => {
    const rows = buildHades2Rows();
    const [first, second] = rows.filter((r) => r.section === "boons");
    const boon = JSON.parse(first.payload);
    const other = JSON.parse(second.payload).name;
    const options =
      kind === "self"
        ? [boon.name]
        : kind === "duplicate"
          ? [other, other]
          : [];
    boon.prerequisites = { boons: [options] };
    first.payload = JSON.stringify(boon);
    expect(() => verifyCatalogRows(rows)).toThrow(/prerequisite/);
  },
);
