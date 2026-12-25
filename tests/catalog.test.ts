import { expect, test } from "vitest";
import {
  assertHttpsUrl,
  diffCatalogReleases,
  digestCatalogRows,
  verifyHades1,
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
