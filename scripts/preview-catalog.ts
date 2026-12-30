import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";

const env = process.env;
assert(
  env.WORKERS_CI === "1" && env.WORKERS_CI_BRANCH === "hades1",
  "Preview builds require the hades1 Workers Builds trigger.",
);
assert(
  env.VITE_PREVIEW_ORIGIN &&
    new URL(env.VITE_PREVIEW_ORIGIN).protocol === "https:",
  "The preview requires an HTTPS VITE_PREVIEW_ORIGIN for sharing links.",
);
assert(!existsSync(".catalog/catalog.sqlite"), "Expected a fresh checkout.");
const release = env.CATALOG_RELEASE;
assert(release && /^[a-f0-9]{24}$/.test(release), "Missing catalog release.");

// Workers Builds limits each secret to 5,000 characters.
const count = Number(env.CATALOG_PARTS);
assert(Number.isSafeInteger(count) && count > 0, "Missing catalog parts.");
let encoded = "";
for (let i = 0; i < count; i++) {
  const part = env[`CATALOG_BR_${i}`];
  assert(part, `Missing catalog part ${i}.`);
  encoded += part;
}
const data = brotliDecompressSync(Buffer.from(encoded, "base64"));
assert.equal(JSON.parse(data.toString()).id, release, "Wrong catalog release.");
mkdirSync(".catalog", { recursive: true });
writeFileSync(".catalog/export.json", data, { flag: "wx", mode: 0o600 });

// Both operations use the build's temporary SQLite database.
for (const args of [["restore"], ["publish", release]]) {
  execFileSync(process.execPath, ["scripts/catalog.ts", ...args], {
    stdio: "inherit",
  });
}
