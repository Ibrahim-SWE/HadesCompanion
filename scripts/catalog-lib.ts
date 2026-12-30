import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { resolveBoonImagePath } from "../src/lib/assets/boonPaths.ts";
import type { BoonData } from "../src/lib/types/hades2.ts";

export const HADES2_SECTIONS = [
  "gods",
  "alchemy",
  "arcana_cards",
  "boons",
  "curses",
  "incantations",
  "keepsakes",
  "pets",
  "tools",
  "weapons",
];

export const HADES1_SECTIONS = [
  "gods",
  "boons",
  "hammers",
  "keepsakes",
  "mirror",
  "pact",
  "weapons",
];

export type CatalogRow = {
  game: number;
  section: string;
  slug: string;
  position: number;
  payload: string;
  source: string;
};

export type CatalogDiff = {
  added: string[];
  removed: string[];
  changed: string[];
};

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function assertHttpsUrl(value: string, label: string) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid source URL for ${label}: ${value}`);
  }
  assert.equal(parsed.protocol, "https:", `Source must use HTTPS for ${label}`);
}

function strings(value: unknown, field: string): string[] {
  assert(
    Array.isArray(value) &&
      value.every((item) => typeof item === "string" && item.trim()),
    `Expected a string array for ${field}`,
  );
  return value;
}

function assertPositiveIntCosts(value: unknown, label: string) {
  assert(
    Array.isArray(value) && value.length > 0,
    `Missing costs for ${label}`,
  );
  for (const n of value) {
    assert(
      typeof n === "number" && Number.isInteger(n) && n > 0,
      `Invalid cost ${String(n)} for ${label}`,
    );
  }
}

export function digestCatalogRows(rows: CatalogRow[]): string {
  return createHash("sha256")
    .update(JSON.stringify(rows))
    .digest("hex")
    .slice(0, 24);
}

export function diffCatalogReleases(
  before: CatalogRow[],
  after: CatalogRow[],
): CatalogDiff {
  const keyOf = (r: CatalogRow) => `${r.game}:${r.section}:${r.slug}`;
  const prev = new Map(before.map((r) => [keyOf(r), r]));
  const next = new Map(after.map((r) => [keyOf(r), r]));
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  for (const [k, row] of next) {
    const old = prev.get(k);
    if (!old) added.push(k);
    else if (
      old.payload !== row.payload ||
      old.position !== row.position ||
      old.source !== row.source
    ) {
      changed.push(k);
    }
  }
  for (const k of prev.keys()) {
    if (!next.has(k)) removed.push(k);
  }
  return {
    added: added.sort(),
    removed: removed.sort(),
    changed: changed.sort(),
  };
}

export function verifyHades1(rows: CatalogRow[]) {
  const records = (section: string) =>
    rows.filter((x) => x.game === 1 && x.section === section);
  for (const section of HADES1_SECTIONS)
    assert(records(section).length, "Missing hades1 " + section);

  const uniqueNames = (section: string) => {
    const items = records(section).map((r) => ({
      slug: r.slug,
      value: JSON.parse(r.payload) as Record<string, unknown>,
    }));
    const seen = new Set<string>();
    for (const { slug, value } of items) {
      assert(
        typeof value.name === "string" && value.name.trim(),
        `Missing name in hades1/${section}/${slug}`,
      );
      assert(
        !seen.has(value.name),
        `Duplicate name "${value.name}" in hades1/${section}`,
      );
      seen.add(value.name);
    }
    return items;
  };

  const godItems = uniqueNames("gods");
  const godNames = new Set(godItems.map((x) => x.value.name as string));
  for (const { slug, value } of godItems) {
    assert(
      typeof value.effect === "string" && value.effect.trim(),
      `Missing effect in hades1/gods/${slug}`,
    );
  }

  const weaponItems = uniqueNames("weapons");
  assert.equal(weaponItems.length, 6, "Expected 6 Infernal Arms");
  const weaponSlugs = new Set<string>();
  const aspectNamesByWeapon = new Map<string, Set<string>>();
  const aspectRefs = new Set<string>();
  for (const { slug, value } of weaponItems) {
    weaponSlugs.add(slug);
    assert(
      Array.isArray(value.aspects) && value.aspects.length > 0,
      `Missing aspects for hades1/weapons/${slug}`,
    );
    const seenAspects = new Set<string>();
    for (const rawAspect of value.aspects) {
      assert(
        isPlainObject(rawAspect),
        `Invalid aspect in hades1/weapons/${slug}`,
      );
      assert(
        typeof rawAspect.name === "string" && rawAspect.name.trim(),
        `Missing aspect name in hades1/weapons/${slug}`,
      );
      assert(
        !seenAspects.has(rawAspect.name),
        `Duplicate aspect "${rawAspect.name}" in ${slug}`,
      );
      assert.equal(
        typeof rawAspect.hidden,
        "boolean",
        `Missing hidden flag in ${slug}`,
      );
      seenAspects.add(rawAspect.name);
      aspectRefs.add(`Aspect of ${rawAspect.name}`);
      assert(
        typeof rawAspect.effect === "string" && rawAspect.effect.trim(),
        `Missing effect for aspect ${rawAspect.name}`,
      );
      assertPositiveIntCosts(rawAspect.costs, `aspect ${rawAspect.name}`);
    }
    aspectNamesByWeapon.set(slug, seenAspects);
  }

  const hammerItems = uniqueNames("hammers");
  const hammersByName = new Map<
    string,
    { weapon: string; conflicts: string[] }
  >();
  for (const { slug, value } of hammerItems) {
    const weapon = value.weapon;
    assert(
      typeof weapon === "string" && weaponSlugs.has(weapon),
      `Invalid weapon "${String(weapon)}" in hades1/hammers/${slug}`,
    );
    assert(
      typeof value.effect === "string" && value.effect.trim(),
      `Missing effect in hades1/hammers/${slug}`,
    );
    const validAspects = aspectNamesByWeapon.get(weapon)!;
    const req = strings(value.requires, `${slug}.requires`);
    const exc = strings(value.excludes, `${slug}.excludes`);
    const con = strings(value.conflicts, `${slug}.conflicts`);
    for (const a of [...req, ...exc]) {
      assert(
        typeof a === "string" && validAspects.has(a),
        `Invalid aspect "${String(a)}" in hades1/hammers/${slug}`,
      );
    }
    for (const a of req) {
      assert(
        !exc.includes(a),
        `Hammer ${slug} both requires and excludes ${a}`,
      );
    }
    hammersByName.set(value.name as string, {
      weapon,
      conflicts: con,
    });
  }
  for (const [name, info] of hammersByName) {
    for (const other of info.conflicts) {
      assert.notEqual(other, name, `Hammer ${name} conflicts with itself`);
      const target = hammersByName.get(other);
      assert(target, `Hammer ${name} references unknown conflict ${other}`);
      assert.equal(
        target.weapon,
        info.weapon,
        `Hammer ${name} conflicts across weapons with ${other}`,
      );
      assert(
        target.conflicts.includes(name),
        `Asymmetric hammer conflict: ${name} -> ${other}`,
      );
    }
  }

  const keepsakeItems = uniqueNames("keepsakes");
  const keepsakeNames = new Set(
    keepsakeItems.map((x) => x.value.name as string),
  );
  for (const { slug, value } of keepsakeItems) {
    assert(
      typeof value.effect === "string" && value.effect.trim(),
      `Missing effect in hades1/keepsakes/${slug}`,
    );
    assert(
      typeof value.giver === "string" && value.giver.trim(),
      `Missing giver in hades1/keepsakes/${slug}`,
    );
    assert.equal(
      typeof value.hidden,
      "boolean",
      `Missing hidden flag in ${slug}`,
    );
    assert.equal(
      typeof value.companion,
      "boolean",
      `Missing companion boolean in hades1/keepsakes/${slug}`,
    );
  }

  const mirrorItems = uniqueNames("mirror");
  const mirrorNames = new Set(mirrorItems.map((x) => x.value.name as string));
  const mirrorPairs = new Set<string>();
  for (const { slug, value } of mirrorItems) {
    assert(
      typeof value.row === "number" &&
        Number.isInteger(value.row) &&
        value.row >= 1 &&
        value.row <= 12,
      `Invalid mirror row in ${slug}`,
    );
    assert(
      value.side === 0 || value.side === 1,
      `Invalid mirror side in ${slug}`,
    );
    const pairKey = `${value.row}:${value.side}`;
    assert(!mirrorPairs.has(pairKey), `Duplicate mirror slot ${pairKey}`);
    mirrorPairs.add(pairKey);
    assert(
      typeof value.effect === "string" && value.effect.trim(),
      `Missing effect in hades1/mirror/${slug}`,
    );
    assertPositiveIntCosts(value.costs, `mirror ${slug}`);
  }
  assert.equal(mirrorPairs.size, 24, "Expected 24 Mirror talents");

  const pactItems = uniqueNames("pact");
  for (const { slug, value } of pactItems) {
    assert(
      typeof value.effect === "string" && value.effect.trim(),
      `Missing effect in hades1/pact/${slug}`,
    );
    assertPositiveIntCosts(value.costs, `pact ${slug}`);
  }

  const boonItems = uniqueNames("boons");
  const boonNames = new Set(boonItems.map((x) => x.value.name as string));
  const boonByName = new Map<string, { excludes: string[] }>();
  const validRefs = new Set([
    ...boonNames,
    ...aspectRefs,
    ...keepsakeNames,
    ...mirrorNames,
  ]);
  for (const { slug, value } of boonItems) {
    assert(
      Array.isArray(value.gods) &&
        value.gods.length > 0 &&
        value.gods.every((g) => typeof g === "string" && godNames.has(g)),
      `Invalid gods in hades1/boons/${slug}`,
    );
    assert(
      typeof value.kind === "string" && value.kind.trim(),
      `Missing kind in hades1/boons/${slug}`,
    );
    assert(
      typeof value.effect === "string" && value.effect.trim(),
      `Missing effect in hades1/boons/${slug}`,
    );
    assert.equal(typeof value.stat, "string", `Missing stat in ${slug}`);
    if (value.condition !== undefined)
      assert(
        typeof value.condition === "string" && value.condition.trim(),
        `Invalid offer condition in ${slug}`,
      );
    strings(value.values, `${slug}.values`);
    const needs = value.needs;
    assert(Array.isArray(needs), `Invalid needs in ${slug}`);
    const excludes = strings(value.excludes, `${slug}.excludes`);
    const excludeSet = new Set<string>();
    for (const ex of excludes) {
      assert(
        typeof ex === "string" && validRefs.has(ex),
        `Unknown exclusion "${String(ex)}" in hades1/boons/${slug}`,
      );
      assert.notEqual(ex, value.name, `Boon ${slug} excludes itself`);
      assert(!excludeSet.has(ex), `Duplicate exclusion "${ex}" in ${slug}`);
      excludeSet.add(ex);
    }
    for (const group of needs) {
      assert(isPlainObject(group), `Invalid prerequisite group in ${slug}`);
      assert(
        Array.isArray(group.options) && group.options.length > 0,
        `Empty prerequisite group in ${slug}`,
      );
      assert(
        typeof group.count === "number" &&
          Number.isInteger(group.count) &&
          group.count >= 1 &&
          group.count <= group.options.length,
        `Invalid prerequisite count in ${slug}`,
      );
      const seenOpts = new Set<string>();
      for (const opt of group.options) {
        assert(
          typeof opt === "string" && validRefs.has(opt),
          `Unknown prerequisite "${String(opt)}" in hades1/boons/${slug}`,
        );
        assert(
          !seenOpts.has(opt),
          `Duplicate prerequisite "${opt}" in ${slug}`,
        );
        assert.notEqual(opt, value.name, `Boon ${slug} requires itself`);
        seenOpts.add(opt);
        assert(
          !excludeSet.has(opt),
          `Contradictory prerequisite and exclusion "${opt}" in hades1/boons/${slug}`,
        );
      }
    }
    boonByName.set(value.name as string, { excludes });
  }
  for (const [name, info] of boonByName) {
    for (const ex of info.excludes) {
      const target = boonByName.get(ex);
      if (target) {
        assert(
          target.excludes.includes(name),
          `Asymmetric boon exclusion: ${name} -> ${ex}`,
        );
      }
    }
  }
}

export function verifyCatalogRows(rows: CatalogRow[]) {
  const records = (section: string) =>
    rows.filter((x) => x.game === 2 && x.section === section);
  for (const section of HADES2_SECTIONS)
    assert(records(section).length, "Missing " + section);
  const gods = new Set(records("gods").map((r) => r.slug));
  const curses = new Set(records("curses").map((r) => r.slug));
  const keepsakes = new Set(
    records("keepsakes").map((r) => JSON.parse(r.payload).name),
  );
  for (const { slug, payload } of records("gods")) {
    const god = JSON.parse(payload);
    const gift = god.hades_2?.keepsake;
    if (gift)
      assert(keepsakes.has(gift), `Unknown keepsake ${gift} for ${slug}`);
    for (const curse of strings(god.hades_2?.curses, `${slug}.curses`)) {
      assert(curses.has(curse), `Unknown curse ${curse} for ${slug}`);
    }
  }
  const boons: BoonData[] = records("boons").map((r) => JSON.parse(r.payload));
  const names = new Set(boons.map((b) => b.name));
  assert.equal(names.size, boons.length, "Duplicate boon");
  for (const b of boons) {
    assert(
      b.name &&
        Array.isArray(b.gods) &&
        b.gods.length &&
        b.gods.every((g) => gods.has(g)),
      b.name,
    );
    assert(
      typeof b.image_path === "string" &&
        !b.image_path.includes("..") &&
        !b.image_path.startsWith("/"),
      `Unsafe image_path for ${b.name}`,
    );
    assert(
      existsSync(
        "." +
          resolveBoonImagePath(
            b.gods.length > 1 ? "shared_boons" : b.gods[0],
            b.image_path,
          ),
      ),
      b.name,
    );
    if (b.prerequisites && "boons" in b.prerequisites) {
      const groups = b.prerequisites.boons;
      const label = `Invalid prerequisite group for ${b.name}`;
      assert(Array.isArray(groups) && groups.length, label);
      for (const group of groups) {
        const options = strings(group, label);
        assert(
          options.length && new Set(options).size === options.length,
          label,
        );
        for (const name of options) {
          assert.notEqual(name, b.name, label);
          assert(names.has(name), b.name + " requires " + name);
        }
      }
    }
    if (b.prerequisites && "satisfy_all" in b.prerequisites)
      for (const req of b.prerequisites.satisfy_all)
        if (typeof req === "string")
          assert(names.has(req), b.name + " requires " + req);
        else
          assert(
            isPlainObject(req) &&
              typeof req.element === "string" &&
              typeof req.amount === "number" &&
              Number.isInteger(req.amount) &&
              req.amount > 0,
            `Invalid satisfy_all requirement for ${b.name}`,
          );
    if (b.prerequisites && "satisfy_one" in b.prerequisites)
      for (const req of b.prerequisites.satisfy_one)
        if (typeof req === "string")
          assert(names.has(req), b.name + " requires " + req);
        else
          assert(
            isPlainObject(req) &&
              typeof req.element === "string" &&
              typeof req.amount === "number" &&
              Number.isInteger(req.amount) &&
              req.amount > 0,
            `Invalid satisfy_one requirement for ${b.name}`,
          );
  }
  // These positions are the bit indices in existing shared Arcana links.
  const cardOrder = records("arcana_cards")
    .sort((a, b) => a.position - b.position)
    .map((r) => r.slug);
  assert.equal(
    createHash("sha256").update(JSON.stringify(cardOrder)).digest("hex"),
    "6f7ada3e4d67a2210a177774f17736e6d85209a9a1db7e1e864abab50417c737",
    "Arcana card order would break shared links",
  );

  const positions = new Map<string, number[]>();
  const keys = new Set<string>();
  for (const row of rows) {
    assert(
      /^[a-z][a-z0-9_]+$/.test(row.section) &&
        row.slug &&
        row.position >= 0 &&
        Number.isInteger(row.position),
      `Invalid row key ${row.game}/${row.section}/${row.slug}`,
    );
    assertHttpsUrl(row.source, `${row.game}/${row.section}/${row.slug}`);
    assert(
      (row.game === 1 && HADES1_SECTIONS.includes(row.section)) ||
        (row.game === 2 && HADES2_SECTIONS.includes(row.section)),
    );
    const value = JSON.parse(row.payload);
    assert(isPlainObject(value));
    const key = `${row.game}:${row.section}`;
    const id = `${key}:${row.slug}`;
    assert(!keys.has(id), `Duplicate record ${id}`);
    keys.add(id);
    const list = positions.get(key) ?? [];
    list.push(row.position);
    positions.set(key, list);
  }
  for (const [key, list] of positions) {
    list.sort((a, b) => a - b);
    list.forEach((pos, idx) =>
      assert.equal(pos, idx, `Non-contiguous position in ${key}: ${pos}`),
    );
  }
  if (rows.some((r) => r.game === 1)) {
    verifyHades1(rows);
  }
}
