import assert from "node:assert/strict";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  diffCatalogReleases,
  digestCatalogRows,
  HADES2_SECTIONS,
  isPlainObject,
  verifyCatalogRows,
  type CatalogRow,
} from "./catalog-lib.ts";
import { checkGameNames } from "./game-names.ts";

const root = ".catalog";
const file = root + "/catalog.sqlite";
const pathFor = (section: string) =>
  "src/lib/data/" + (section === "gods" ? "" : "hades2/") + section + ".json";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));

function legacy(): CatalogRow[] {
  return HADES2_SECTIONS.flatMap((section) =>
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

function hydrate(
  rows: CatalogRow[],
  mode: "write" | "compare" | "legacy" = "write",
) {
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

const [action = "check", version, otherVersion] = process.argv.slice(2);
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

function load(id: string): CatalogRow[] {
  const rows = db
    .prepare(
      "select game,section,slug,position,payload,source from entries where release=? order by game,section,position",
    )
    .all(id) as CatalogRow[];
  assert(rows.length, `Unknown or empty release: ${id}`);
  return rows;
}

if (action === "list") {
  const releases = db
    .prepare(
      `select r.id, r.created, r.published, count(e.slug) as count
       from releases r
       left join entries e on e.release = r.id
       group by r.id
       order by r.published desc, r.created desc`,
    )
    .all() as {
    id: string;
    created: string;
    published: number;
    count: number;
  }[];
  for (const r of releases) {
    console.log(
      `${r.published ? "*" : " "} ${r.id}  ${r.count} records  ${r.created}`,
    );
  }
} else if (action === "diff") {
  assert(version && otherVersion, "Usage: diff <oldId> <newId>");
  const diff = diffCatalogReleases(load(version), load(otherVersion));
  console.log(JSON.stringify(diff, null, 2));
} else if (action === "import" || action === "restore") {
  let rows: CatalogRow[] =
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
  verifyCatalogRows(rows);
  const id = digestCatalogRows(rows);
  db.exec("begin immediate");
  db.prepare("insert or ignore into releases(id) values(?)").run(id);
  const insert = db.prepare(
    "insert or ignore into entries values(?,?,?,?,?,?,?)",
  );
  for (const r of rows)
    insert.run(id, r.game, r.section, r.slug, r.position, r.payload, r.source);
  assert.equal(digestCatalogRows(load(id)), id);
  if (action === "restore") assert.equal(id, read(root + "/export.json").id);
  else if (!current) hydrate(load(id), "legacy");
  db.exec("commit");
  console.log("Verified draft", id, rows.length, "records");
} else if (action !== "backup") {
  const id = version ?? current;
  assert(id, "Import and publish a local draft first");
  const rows = load(id);
  assert.equal(digestCatalogRows(rows), id, "Unexpected dataset checksum");
  verifyCatalogRows(rows);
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
  else if (action === "check-names")
    console.log(checkGameNames(rows), "English names matched");
  else throw new Error("Unknown catalog command");
  console.log(action, id, rows.length, "records");
}
db.close();
