import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  jsonLdForCauldronList,
  jsonLdForGod,
  jsonLdForHades1Home,
  jsonLdForHades1Section,
  jsonLdForHades2Home,
  jsonLdForHome,
  serializeJsonLd,
} from "#lib/json-ld.ts";
import { buildSitemapXml } from "#lib/sitemap.ts";

test("home and hub structured data cover both games", () => {
  const home = jsonLdForHome();
  const list = home.find((x) => x["@type"] === "ItemList")!;
  const urls = (list.itemListElement as { url: string }[]).map((x) => x.url);
  expect(urls).toContain("https://hadescompanion.com/hades1");
  expect(urls).toContain("https://hadescompanion.com/hades2");

  const h1 = jsonLdForHades1Home();
  expect(h1.some((x) => x["@type"] === "BreadcrumbList")).toBe(true);
  const h1Section = jsonLdForHades1Section("boons", "Boons", "Browse boons.");
  expect(h1Section.some((x) => x["@type"] === "WebPage")).toBe(true);
  const h2 = jsonLdForHades2Home();
  expect(h2.some((x) => x["@type"] === "ItemList")).toBe(true);
});

test("god breadcrumbs include Hades II and cauldron items are sorted", () => {
  const god = jsonLdForGod("Zeus", "King of the Olympians");
  const crumbs = god.find((x) => x["@type"] === "BreadcrumbList")!;
  const names = (crumbs.itemListElement as { name: string }[]).map(
    (x) => x.name,
  );
  expect(names).toEqual(["Home", "Hades II", "Gods & Characters", "Zeus"]);

  const cauldron = jsonLdForCauldronList();
  const list = cauldron.find((x) => x["@type"] === "ItemList")!;
  const items = list.itemListElement as { name: string }[];
  expect(items.length).toBeGreaterThan(20);
});

test("serializeJsonLd escapes closing script characters", () => {
  const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
  expect(out).not.toContain("<");
  expect(out).toContain("\\u003c/script>");
});

test("static sitemap matches buildSitemapXml()", () => {
  const file = readFileSync("static/sitemap.xml", "utf8");
  expect(file).toBe(buildSitemapXml());
});
