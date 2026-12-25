import { expect, test } from "vitest";
import {
  parseWeaponFromSearchParams,
  buildWeaponReplaceHref,
} from "#lib/weapons-url.ts";
import {
  parsePetFromSearchParams,
  buildPetReplaceHref,
} from "#lib/animals-url.ts";

test("previously shared weapon links survive a round trip", () => {
  const href = "/hades2/weapons?weapon=Witch%27s+Staff";
  const url = new URL(href, "https://hadescompanion.com");
  const name = parseWeaponFromSearchParams(url.searchParams, ["Witch's Staff"]);
  expect(buildWeaponReplaceHref(name, url.pathname)).toBe(href);
});

test("unknown familiars fall back to the unfiltered list", () => {
  const params = new URLSearchParams("pet=invalid");
  expect(parsePetFromSearchParams(params, ["Frinos"])).toBe("all");
  expect(buildPetReplaceHref("all", "/hades2/animals")).toBe("/hades2/animals");
  expect(buildPetReplaceHref("Frinos", "/hades2/animals")).toBe(
    "/hades2/animals?pet=Frinos",
  );
});
