import {
  decodeH1FilterMask,
  encodeH1FilterMask,
  type StructuredH1BoonFilters,
} from "./boons-filter-codec.ts";
import { H1_GOD_TO_INDEX, H1_TYPE_TO_INDEX } from "./boons-filter-registry.ts";
import {
  arraysEqual,
  buildFilterReplaceHref,
  formatBoonShareSummary,
  joinCapped,
  serializeFilterSearchParams,
  triStateLabel,
} from "../boons-filter-shared.ts";

export type H1BoonFilterState = StructuredH1BoonFilters & {
  searchQuery: string;
};

export const EMPTY_H1_BOON_FILTER_STATE: H1BoonFilterState = {
  selectedGods: [],
  selectedTypes: [],
  coreFilter: null,
  duoFilter: null,
  legendaryFilter: null,
  castFilter: null,
  flareFilter: null,
  searchQuery: "",
};

const H1_BOONS_PATH = "/hades1/boons";

/** Compact base36-encoded filter bitmask (matches Hades 2). */
export const H1_FILTER_URL_PARAM = "f";
/** Search text (matches Hades 2). */
export const H1_SEARCH_URL_PARAM = "q";

function parseLegacyTri(
  raw: string | null,
  impliedTrue = false,
): boolean | null {
  if (raw === "1") return true;
  if (raw === "0") return false;
  return impliedTrue ? true : null;
}

export function parseH1BoonFiltersFromSearchParams(
  params: URLSearchParams,
): H1BoonFilterState {
  const token = params.get(H1_FILTER_URL_PARAM);
  const searchQuery = params.get(H1_SEARCH_URL_PARAM) ?? "";

  if (token) {
    return {
      ...EMPTY_H1_BOON_FILTER_STATE,
      ...decodeH1FilterMask(token),
      searchQuery,
    };
  }

  // Fallback for legacy Hades 1 links (?god=, ?kind=, ?duo=, ?legendary=, ?core=, ?cast=, ?flare=)
  const legacyGod = params.get("god");
  const legacyKind = params.get("kind");
  const legacyCast = params.get("cast");

  const selectedGods =
    legacyGod && H1_GOD_TO_INDEX.has(legacyGod) ? [legacyGod] : [];
  const selectedTypes =
    legacyKind &&
    legacyKind !== "Duo" &&
    legacyKind !== "Legendary" &&
    H1_TYPE_TO_INDEX.has(legacyKind)
      ? [legacyKind]
      : [];

  return {
    selectedGods,
    selectedTypes,
    coreFilter: parseLegacyTri(params.get("core")),
    duoFilter: parseLegacyTri(params.get("duo"), legacyKind === "Duo"),
    legendaryFilter: parseLegacyTri(
      params.get("legendary"),
      legacyKind === "Legendary",
    ),
    castFilter: parseLegacyTri(
      legacyCast,
      legacyCast === "standard" || legacyCast === "shield",
    ),
    flareFilter: parseLegacyTri(params.get("flare"), legacyCast === "shield"),
    searchQuery,
  };
}

export function serializeH1BoonFiltersToSearchParams(
  state: H1BoonFilterState,
): URLSearchParams {
  return serializeFilterSearchParams(
    H1_FILTER_URL_PARAM,
    H1_SEARCH_URL_PARAM,
    encodeH1FilterMask(state),
    state.searchQuery,
  );
}

/** Href for replaceState — pathname-only when empty so params are actually cleared. */
export function buildH1BoonFilterReplaceHref(
  state: H1BoonFilterState,
  pathname: string = H1_BOONS_PATH,
): string {
  return buildFilterReplaceHref(
    pathname,
    serializeH1BoonFiltersToSearchParams(state),
  );
}

export function buildH1ShareUrl(
  state: H1BoonFilterState,
  origin: string,
): string {
  return `${origin.replace(/\/$/, "")}${buildH1BoonFilterReplaceHref(state, H1_BOONS_PATH)}`;
}

export function buildH1ShareSummary(
  state: H1BoonFilterState,
  resultCount?: number,
): string {
  const parts: string[] = [];

  if (state.selectedGods.length > 0) parts.push(joinCapped(state.selectedGods));
  if (state.selectedTypes.length > 0) {
    parts.push(joinCapped(state.selectedTypes));
  }

  for (const label of [
    triStateLabel("Duo", state.duoFilter),
    triStateLabel("Legendary", state.legendaryFilter),
    triStateLabel("Core", state.coreFilter),
    triStateLabel("Cast", state.castFilter),
    triStateLabel("Beowulf Flare", state.flareFilter),
  ]) {
    if (label) parts.push(label);
  }

  return formatBoonShareSummary(
    "Hades Boons",
    parts,
    state.searchQuery,
    resultCount,
  );
}

export function h1BoonFilterStatesEqual(
  a: H1BoonFilterState,
  b: H1BoonFilterState,
): boolean {
  return (
    a.searchQuery.trim() === b.searchQuery.trim() &&
    a.coreFilter === b.coreFilter &&
    a.duoFilter === b.duoFilter &&
    a.legendaryFilter === b.legendaryFilter &&
    a.castFilter === b.castFilter &&
    a.flareFilter === b.flareFilter &&
    arraysEqual(a.selectedGods, b.selectedGods) &&
    arraysEqual(a.selectedTypes, b.selectedTypes)
  );
}

export function h1BoonFilterUrlMatchesState(
  state: H1BoonFilterState,
  url: URL,
): boolean {
  return h1BoonFilterStatesEqual(
    state,
    parseH1BoonFiltersFromSearchParams(url.searchParams),
  );
}
