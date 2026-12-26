import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CatalogRow } from "./catalog-lib.ts";

// Read only literal English display names. No game code or data is imported.
export function displayNames(text: string) {
  const result = new Set<string>();
  const source = text.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, name] of source.matchAll(
    /^\s*DisplayName\s*=\s*"((?:\\.|[^"\\])*)"/gm,
  )) {
    const key = name.replace(/\{#.*?\}/g, "").trim();
    if (key) result.add(key);
  }
  return result;
}

function readNames(game: number) {
  const steam = join(
    process.env.HOME ?? "",
    "Library/Application Support/Steam/steamapps/common",
  );
  const content =
    game === 1
      ? (process.env.HADES1_CONTENT ??
        join(steam, "Hades/Game.macOS.app/Contents/Resources/Content"))
      : (process.env.HADES2_CONTENT ??
        join(steam, "Hades II/Hades II.app/Contents/Resources/Content"));
  const files = ["HelpText", "MiscText"];
  if (game === 2) files.push("ScreenText", "TraitText");
  return displayNames(
    files
      .map((file) =>
        readFileSync(join(content, "Game/Text/en", file + ".en.sjson"), "utf8"),
      )
      .join("\n"),
  );
}

export function checkGameNames(rows: CatalogRow[], load = readNames) {
  const missing: string[] = [];
  let checked = 0;
  for (const game of [1, 2]) {
    const names = load(game);
    for (const row of rows) {
      if (row.game !== game) continue;
      const entry = JSON.parse(row.payload);
      function check(name: string) {
        checked++;
        if (!names.has(name))
          missing.push(`hades${game}/${row.section}/${row.slug} — ${name}`);
      }
      check(entry.name ?? row.slug);
      if (row.section === "weapons") {
        for (const aspect of entry.aspects)
          check(game === 1 ? "Aspect of " + aspect.name : aspect.name);
        for (const hammer of entry.upgrades ?? []) check(hammer.name);
      }
      if (row.section === "pets") {
        for (const key of ["bond1", "bond2", "bond3"])
          check(entry[key].bondName);
      }
    }
  }
  if (missing.length)
    throw new Error("Missing English display names\n" + missing.join("\n"));
  return checked;
}
