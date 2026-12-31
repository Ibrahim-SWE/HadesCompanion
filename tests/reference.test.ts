import { expect, test } from "vitest";
import { existsSync } from "node:fs";
import { entries, paths } from "#lib/server/reference/index.ts";
import { referencePage } from "#lib/server/reference/page.ts";
import { SITEMAP_PATHS } from "#lib/sitemap.ts";
import {
  hiddenAspectLabels,
  hiddenGifts,
  isHiddenRef,
} from "#lib/hades1/spoilers.ts";
import { boons, hammers } from "#lib/hades1/catalog.ts";
import { decode } from "#lib/hades1/plan.ts";
import { slug } from "#lib/reference.ts";
import { buildArcanaGrid } from "#lib/arcana-grid.ts";
import { parseCardBuildFromSearchParams } from "#lib/cards-url.ts";
import cards from "#lib/data/hades2/arcana_cards.json";

test("public references have distinct stable URLs, artwork, and valid related links", () => {
  const urls = new Set(SITEMAP_PATHS);
  expect(urls.size).toBe(SITEMAP_PATHS.length);
  const titles = new Set();
  const hidden = [
    ...hiddenAspectLabels,
    ...hiddenGifts,
    ...[...boons, ...hammers].map((b) => b.name).filter(isHiddenRef),
  ];
  for (const entry of entries) {
    const { game, category, article, seo, breadcrumbs } = referencePage(entry);
    const url = seo.canonicalPath;
    expect(urls.has(url), url).toBe(true);
    expect(titles.has(seo.title), seo.title).toBe(false);
    titles.add(seo.title);
    expect(breadcrumbs.at(-1)?.path).toBe(url);
    expect(article.parts.length, url).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(article), url).not.toMatch(
      /_Icon|undefined|\[object Object\]/,
    );
    if (game === "hades1") {
      for (const name of hidden)
        expect(JSON.stringify(article), url).not.toContain(name);
    }
    if (article.art) {
      const file =
        game === "hades1"
          ? "hades1/" + category + "/" + article.art + ".webp"
          : category + "/" + article.art;
      expect(existsSync("src/lib/assets/" + file), url + " " + file).toBe(true);
    }
    for (const row of [
      article.action,
      ...article.parts.flatMap((p) => p.rows ?? []),
    ]) {
      if (!row.path) continue;
      const dest = new URL(row.path, "https://hadescompanion.com");
      expect(urls.has(dest.pathname), url + " → " + row.path).toBe(true);
      if (dest.searchParams.has("build"))
        expect(decode(dest.searchParams.get("build")!), url).not.toBeNull();
    }
  }
});

test("Awakening card names keep the existing planner identifiers", () => {
  const page = referencePage(paths.get("/hades2/cards/judgment")!);
  expect(page.article.parts[0].text).toContain("3 cards");
  expect(page.article.action.path).toBe("/hades2/cards");
  const grid = buildArcanaGrid(cards);
  for (const [key, c] of Object.entries(cards)) {
    const { article } = referencePage(
      paths.get("/hades2/cards/" + slug(c.name))!,
    );
    const { searchParams } = new URL(
      article.action.path!,
      "https://hadescompanion.com",
    );
    const state = parseCardBuildFromSearchParams(
      searchParams,
      grid.numberToName,
      grid.nameToNumber,
    );
    expect(state.manualCards).toEqual(c.graspCost === "0" ? [] : [key]);
  }
});
