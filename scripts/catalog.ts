import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  copyFileSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { resolveBoonImagePath } from "../src/lib/assets/boonPaths.ts";
import type { BoonData } from "../src/lib/types/hades2.ts";

const root = ".catalog";
const file = root + "/catalog.sqlite";
const sections = [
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
const pathFor = (section: string) =>
  "src/lib/data/" + (section === "gods" ? "" : "hades2/") + section + ".json";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
type Row = {
  game: number;
  section: string;
  slug: string;
  position: number;
  payload: string;
  source: string;
};

function legacy() {
  return sections.flatMap((section) =>
    Object.entries(read(pathFor(section))).map(([slug, value], position) => ({
      game: 2,
      section,
      slug,
      position,
      payload: JSON.stringify(value),
      source:
        "https://github.com/Ibrahim-SWE/HadesCompanion/blob/48e18925c9eabe8201db5220eeffbee2ccd98092/" +
        pathFor(section),
    })),
  );
}
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function assertHttpsUrl(value: string, label: string) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid source URL for ${label}: ${value}`);
  }
  assert.equal(parsed.protocol, "https:", `Source must use HTTPS for ${label}`);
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

function verifyHades1(rows: Row[]) {
  const required = [
    "gods",
    "boons",
    "hammers",
    "keepsakes",
    "mirror",
    "pact",
    "weapons",
  ];
  const records = (section: string) =>
    rows.filter((x) => x.game === 1 && x.section === section);
  for (const section of required)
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
    const req = Array.isArray(value.requires) ? value.requires : [];
    const exc = Array.isArray(value.excludes) ? value.excludes : [];
    const con = Array.isArray(value.conflicts) ? value.conflicts : [];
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
      conflicts: con as string[],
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
    const needs = Array.isArray(value.needs) ? value.needs : [];
    const excludes = Array.isArray(value.excludes) ? value.excludes : [];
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
        seenOpts.add(opt);
        assert(
          !excludeSet.has(opt),
          `Contradictory prerequisite and exclusion "${opt}" in hades1/boons/${slug}`,
        );
      }
    }
    boonByName.set(value.name as string, { excludes: excludes as string[] });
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

function verify(rows: Row[]) {
  const records = (section: string) =>
    rows.filter((x) => x.game === 2 && x.section === section);
  for (const section of sections)
    assert(records(section).length, "Missing " + section);
  const gods = new Set(records("gods").map((r) => r.slug));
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
    if (b.prerequisites && "boons" in b.prerequisites)
      for (const name of b.prerequisites.boons.flat())
        assert(names.has(name), b.name + " requires " + name);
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
  assert.equal(records("arcana_cards").length, 25);

  const positions = new Map<string, number[]>();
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
      row.game === 1 || (row.game === 2 && sections.includes(row.section)),
    );
    const value = JSON.parse(row.payload);
    assert(isPlainObject(value));
    const key = `${row.game}:${row.section}`;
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
function hydrate(rows: Row[], mode: "write" | "compare" | "legacy" = "write") {
  for (const game of [1, 2]) {
    const subset = rows.filter((r) => r.game === game);
    for (const section of new Set(subset.map((r) => r.section))) {
      const group = subset.filter((r) => r.section === section);
      const data =
        game === 2 && section === "tools"
          ? group.map((r) => JSON.parse(r.payload))
          : Object.fromEntries(
              group.map((r) => [r.slug, JSON.parse(r.payload)]),
            );
      const path =
        game === 2
          ? pathFor(section)
          : "src/lib/data/hades1/" + section + ".json";
      if (mode === "legacy" && game !== 2) continue;
      if (mode !== "write")
        assert.equal(JSON.stringify(data), JSON.stringify(read(path)), path);
      else {
        mkdirSync(path.slice(0, path.lastIndexOf("/")), { recursive: true });
        writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
      }
    }
  }
}
const [action = "check", version] = process.argv.slice(2);
mkdirSync(root + "/draft", { recursive: true });
if (existsSync(file) && ["import", "publish", "backup"].includes(action)) {
  mkdirSync(root + "/backups", { recursive: true });
  const stamp = Date.now();
  let backupPath = `${root}/backups/${stamp}.sqlite`;
  let suffix = 0;
  while (existsSync(backupPath)) {
    suffix += 1;
    backupPath = `${root}/backups/${stamp}-${suffix}.sqlite`;
  }
  copyFileSync(file, backupPath, 1);
  if (action === "backup") console.log("backup", backupPath);
}
const db = new DatabaseSync(file);
db.exec("PRAGMA foreign_keys=ON");
if (!db.prepare("select name from sqlite_master where name='releases'").get()) {
  db.exec(readFileSync("migrations/0000_catalog.sql", "utf8"));
}
const current = db.prepare("select id from releases where published=1").get()
  ?.id as string | undefined;
function load(id: string) {
  return db
    .prepare(
      "select game,section,slug,position,payload,source from entries where release=? order by game,section,position",
    )
    .all(id) as Row[];
}
const digest = (rows: Row[]) =>
  createHash("sha256").update(JSON.stringify(rows)).digest("hex").slice(0, 24);
if (action === "import" || action === "restore") {
  let rows: Row[] =
    action === "restore"
      ? read(root + "/export.json").rows
      : current
        ? load(current)
        : legacy();
  if (action === "import")
    for (const f of readdirSync(root + "/draft")
      .filter((f) => f.endsWith(".json"))
      .sort()) {
      const { source, entries } = read(root + "/draft/" + f);
      assert(isPlainObject(entries), `Invalid entries object in ${f}`);
      const game = f.startsWith("hades2-") ? 2 : 1;
      const section = f.replace(/^hades2-/, "").slice(0, -5);
      assert(Object.keys(entries).length, "Refusing empty section");
      rows = rows.filter((r) => r.game !== game || r.section !== section);
      Object.entries(entries).forEach(([slug, value], position) =>
        rows.push({
          game,
          section,
          slug,
          position,
          payload: JSON.stringify(value),
          source,
        }),
      );
    }
  rows.sort(
    (a, b) =>
      a.game - b.game ||
      a.section.localeCompare(b.section, "en") ||
      a.position - b.position,
  );
  verify(rows);
  const id = digest(rows);
  db.exec("begin immediate");
  db.prepare("insert or ignore into releases(id) values(?)").run(id);
  const insert = db.prepare(
    "insert or ignore into entries values(?,?,?,?,?,?,?)",
  );
  for (const r of rows)
    insert.run(id, r.game, r.section, r.slug, r.position, r.payload, r.source);
  assert.equal(digest(load(id)), id);
  if (action === "restore") assert.equal(id, read(root + "/export.json").id);
  else if (!current) hydrate(load(id), "legacy");
  db.exec("commit");
  console.log("Verified draft", id, rows.length, "records");
} else if (action !== "backup") {
  const id = version ?? current;
  assert(id, "Import and publish a local draft first");
  const rows = load(id);
  assert.equal(digest(rows), id, "Unexpected dataset checksum");
  verify(rows);
  if (action === "publish") {
    assert(version, "Specify the verified draft id");
    hydrate(rows);
    db.exec(
      "begin immediate; update releases set published=0 where published=1;",
    );
    db.prepare("update releases set published=1 where id=?").run(id);
    db.exec("commit");
  } else if (action === "export")
    writeFileSync(root + "/export.json", JSON.stringify({ id, rows }));
  else if (action === "hydrate") hydrate(rows);
  else if (action === "check") hydrate(rows, "compare");
  else throw new Error("Unknown catalog command");
  console.log(action, id, rows.length, "records");
}
db.close();
