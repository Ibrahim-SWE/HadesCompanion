import { test } from "vitest";
import assert from "node:assert/strict";
import {
  decodeH1FilterMask,
  encodeH1FilterMask,
} from "../src/lib/hades1/boons-filter-codec.ts";
import {
  buildH1BoonFilterReplaceHref,
  EMPTY_H1_BOON_FILTER_STATE,
  parseH1BoonFiltersFromSearchParams,
  serializeH1BoonFiltersToSearchParams,
  type H1BoonFilterState,
} from "../src/lib/hades1/boons-filter-url.ts";

const fullState: H1BoonFilterState = {
  selectedGods: ["Aphrodite", "Athena", "Zeus"],
  selectedTypes: ["Attack", "Cast", "Special"],
  coreFilter: true,
  duoFilter: false,
  legendaryFilter: true,
  castFilter: null,
  flareFilter: false,
  searchQuery: "divine strike",
};

test("Hades 1 structured filters round-trip through the bitmask", () => {
  const code = encodeH1FilterMask(fullState);
  assert.ok(code.length > 0 && code.length <= 8, `unexpected token: ${code}`);

  const decoded = decodeH1FilterMask(code);
  assert.ok(decoded !== null);
  assert.deepEqual(decoded.selectedGods, fullState.selectedGods);
  assert.deepEqual(decoded.selectedTypes, fullState.selectedTypes);
  assert.equal(decoded.coreFilter, true);
  assert.equal(decoded.duoFilter, false);
  assert.equal(decoded.legendaryFilter, true);
  assert.equal(decoded.castFilter, null);
  assert.equal(decoded.flareFilter, false);
});

test("Hades 1 full state round-trips through URL params (f + q)", () => {
  const href = buildH1BoonFilterReplaceHref(fullState, "/hades1/boons");
  const url = new URL(href, "https://example.com");

  assert.ok(url.searchParams.has("f"));
  assert.equal(url.searchParams.get("q"), "divine strike");

  const parsed = parseH1BoonFiltersFromSearchParams(url.searchParams);
  assert.deepEqual(parsed, fullState);
});

test("Hades 1 empty state produces a bare path with no params", () => {
  const href = buildH1BoonFilterReplaceHref(
    EMPTY_H1_BOON_FILTER_STATE,
    "/hades1/boons",
  );
  assert.equal(href, "/hades1/boons");
});

test("Hades 1 search-only state writes just q", () => {
  const params = serializeH1BoonFiltersToSearchParams({
    ...EMPTY_H1_BOON_FILTER_STATE,
    searchQuery: "merciful end",
  });
  assert.equal(params.get("f"), null);
  assert.equal(params.get("q"), "merciful end");
});

test("Hades 1 invalid f token falls back to empty filters", () => {
  const params = new URLSearchParams("f=!!!&q=hi");
  const parsed = parseH1BoonFiltersFromSearchParams(params);
  assert.deepEqual(parsed, {
    ...EMPTY_H1_BOON_FILTER_STATE,
    searchQuery: "hi",
  });
});

test("Hades 1 legacy query params still parse cleanly", () => {
  const parsed = parseH1BoonFiltersFromSearchParams(
    new URLSearchParams("god=Zeus&kind=Duo&cast=shield&q=test"),
  );
  assert.deepEqual(parsed, {
    selectedGods: ["Zeus"],
    selectedTypes: [],
    coreFilter: null,
    duoFilter: true,
    legendaryFilter: null,
    castFilter: true,
    flareFilter: true,
    searchQuery: "test",
  });
});
