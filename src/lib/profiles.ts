export const MAX_BOND_LEVEL = 3;
export const keys = {
  hades1: ["plan", "unlocked"],
  hades2: [
    "unlocked-incantations",
    "incantations-filter",
    "unlocked-pets",
    "pet-bond-levels",
    "tool-statuses",
    "unlocked-keepsakes",
    "keepsakes-filter",
  ],
};
export type Game = keyof typeof keys;
export type Profile = { name: string; id: string };
export const base: Profile = { name: "Default", id: "default" };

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

export function listProfiles(game: Game): Profile[] {
  const raw = localStorage.getItem(game + ":profiles");
  if (!raw) return [base];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [base];
    const valid = parsed.filter(
      (item): item is Profile =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Profile).id === "string" &&
        (item as Profile).id.length > 0 &&
        typeof (item as Profile).name === "string" &&
        (item as Profile).name.trim().length > 0,
    );
    return valid.some((p) => p.id === base.id) ? valid : [base, ...valid];
  } catch {
    return [base];
  }
}

export function active(game: Game): Profile {
  const selectedId = localStorage.getItem(game + ":active");
  return listProfiles(game).find((p) => p.id === selectedId) ?? base;
}

function scoped(key: string, id?: string) {
  const game = key.split(":")[0] as Game;
  const selected = id ?? active(game).id;
  return selected === base.id ? key : selected + ":" + key;
}

export const progress = {
  getItem: (key: string) => localStorage.getItem(scoped(key)),
  setItem: (key: string, value: string) =>
    localStorage.setItem(scoped(key), value),
  removeItem: (key: string) => localStorage.removeItem(scoped(key)),
};

export function snapshot(game: Game, profile: Profile) {
  const fields = keys[game].map((k) => [
    k,
    localStorage.getItem(scoped(game + ":" + k, profile.id)),
  ]);
  return {
    version: 1,
    game,
    name: profile.name,
    values: Object.fromEntries(fields),
  };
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
      if (value !== "" && !value.startsWith("1.")) {
        throw new Error("Invalid build plan format.");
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
  for (const k of keys[game]) {
    const value = values[k];
    if (typeof value === "string") {
      localStorage.setItem(scoped(game + ":" + k, profile.id), value);
    }
  }
  localStorage.setItem(
    game + ":profiles",
    JSON.stringify([...profiles, profile]),
  );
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

// Leave the original seven keys in place. Create a separately stored recovery copy once.
export async function backupLegacy() {
  const data = snapshot("hades2", base);
  if (!Object.values(data.values).some((v) => v !== null)) return;
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("hades-companion", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("backups");
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("Database upgrade blocked."));
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("backups", "readwrite");
      const table = tx.objectStore("backups");
      const get = table.get("legacy");
      get.onsuccess = () => {
        if (!get.result) table.add(data, "legacy");
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("Backup aborted."));
      tx.onerror = () => reject(tx.error ?? new Error("Backup failed."));
    });
  } finally {
    db.close();
  }
}
