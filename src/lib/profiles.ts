import { decode } from "#lib/hades1/plan.ts";

import {
  base,
  keys,
  listProfiles,
  MAX_BOND_LEVEL,
  scoped,
  type Game,
  type Profile,
} from "./profile-storage.ts";

export {
  active,
  backupLegacy,
  base,
  keys,
  listProfiles,
  MAX_BOND_LEVEL,
  progress,
  snapshot,
  type Game,
  type Profile,
} from "./profile-storage.ts";

const VALID_FILTERS = new Set(["all", "locked", "unlocked"]);
const VALID_TOOL_STATUSES = new Set(["locked", "unlocked", "upgraded"]);

export function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "profile"
  );
}

function validateProfileName(
  profiles: Profile[],
  rawName: string,
  ignoreId?: string,
): string {
  const trimmed = rawName.trim();
  if (!trimmed || trimmed.length > 40) {
    throw new Error("Choose a name between 1 and 40 characters.");
  }
  if (profiles.some((p) => p.id !== ignoreId && p.name === trimmed)) {
    throw new Error("A profile with that name already exists.");
  }
  return trimmed;
}

function validateValues(game: Game, values: Record<string, unknown>) {
  for (const k of keys[game]) {
    const value = values[k];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string" || value.length > 150000) {
      throw new Error("Invalid save field.");
    }
    if (k.endsWith("-filter")) {
      if (!VALID_FILTERS.has(value)) {
        throw new Error("Invalid filter value.");
      }
    } else if (k === "plan") {
      if (value !== "" && !decode(value, { allowLegacyConflicts: true })) {
        throw new Error("The build plan in this backup is invalid.");
      }
    } else {
      let parsed: unknown;
      try {
        parsed = JSON.parse(value);
      } catch {
        throw new Error("Invalid JSON progress data.");
      }
      if (k.startsWith("unlocked")) {
        if (
          !Array.isArray(parsed) ||
          !parsed.every((x) => typeof x === "string")
        ) {
          throw new Error("Invalid unlock data.");
        }
      } else if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        throw new Error("Invalid progress data.");
      } else if (k === "tool-statuses") {
        for (const v of Object.values(parsed as Record<string, unknown>)) {
          if (typeof v !== "string" || !VALID_TOOL_STATUSES.has(v)) {
            throw new Error("Invalid tool status value.");
          }
        }
      } else if (k === "pet-bond-levels") {
        for (const v of Object.values(parsed as Record<string, unknown>)) {
          if (
            typeof v !== "number" ||
            !Number.isInteger(v) ||
            v < 0 ||
            v > MAX_BOND_LEVEL
          ) {
            throw new Error("Invalid familiar bond level.");
          }
        }
      }
    }
  }
}

export function addProfile(
  game: Game,
  name: string,
  values: Record<string, unknown> = {},
): Profile {
  const profiles = listProfiles(game);
  const trimmed = validateProfileName(profiles, name);
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    throw new Error("Invalid profile data.");
  }
  validateValues(game, values);
  const profile = { name: trimmed, id: crypto.randomUUID() };
  const written: string[] = [];
  try {
    for (const k of keys[game]) {
      const value = values[k];
      if (typeof value !== "string") continue;
      const key = scoped(game + ":" + k, profile.id);
      localStorage.setItem(key, value);
      written.push(key);
    }
    localStorage.setItem(
      game + ":profiles",
      JSON.stringify([...profiles, profile]),
    );
  } catch (error) {
    for (const key of written) localStorage.removeItem(key);
    throw error;
  }
  return profile;
}

export function renameProfile(game: Game, id: string, name: string): Profile {
  if (id === base.id) {
    throw new Error("The Default profile cannot be renamed.");
  }
  const profiles = listProfiles(game);
  const target = profiles.find((p) => p.id === id);
  if (!target) {
    throw new Error("Profile not found.");
  }
  const trimmed = validateProfileName(profiles, name, id);
  const updated = profiles.map((p) =>
    p.id === id ? { ...p, name: trimmed } : p,
  );
  localStorage.setItem(game + ":profiles", JSON.stringify(updated));
  return { ...target, name: trimmed };
}

export function deleteProfile(game: Game, id: string): void {
  if (id === base.id) {
    throw new Error("The Default profile cannot be deleted.");
  }
  const profiles = listProfiles(game);
  if (!profiles.some((p) => p.id === id)) {
    throw new Error("Profile not found.");
  }
  for (const k of keys[game]) {
    localStorage.removeItem(scoped(game + ":" + k, id));
  }
  const remaining = profiles.filter((p) => p.id !== id);
  localStorage.setItem(game + ":profiles", JSON.stringify(remaining));
  if (localStorage.getItem(game + ":active") === id) {
    localStorage.setItem(game + ":active", base.id);
  }
}
