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
    assert(b.name && b.gods.length && b.gods.every((g) => gods.has(g)), b.name);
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
  }
  assert.equal(records("arcana_cards").length, 25);
  for (const row of rows) {
    assert(
      /^[a-z][a-z0-9_]+$/.test(row.section) &&
        row.slug &&
        /^https:\/\//.test(row.source),
    );
    assert(
      row.game === 1 || (row.game === 2 && sections.includes(row.section)),
    );
    const value = JSON.parse(row.payload);
    assert(value && typeof value === "object" && !Array.isArray(value));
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
  copyFileSync(file, root + "/backups/" + Date.now() + ".sqlite", 1);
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
    db.exec(
      "begin immediate; update releases set published=0 where published=1;",
    );
    db.prepare("update releases set published=1 where id=?").run(id);
    db.exec("commit");
    hydrate(rows);
  } else if (action === "export")
    writeFileSync(root + "/export.json", JSON.stringify({ id, rows }));
  else if (action === "hydrate") hydrate(rows);
  else if (action === "check") hydrate(rows, "compare");
  else throw new Error("Unknown catalog command");
  console.log(action, id, rows.length, "records");
}
db.close();
