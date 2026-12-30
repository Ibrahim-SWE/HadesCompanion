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
    const profiles = new Map([[base.id, base]]);
    for (const profile of valid) {
      if (!profiles.has(profile.id)) profiles.set(profile.id, profile);
    }
    return [...profiles.values()];
  } catch {
    return [base];
  }
}

export function active(game: Game): Profile {
  const selectedId = localStorage.getItem(game + ":active");
  return listProfiles(game).find((p) => p.id === selectedId) ?? base;
}

export function scoped(key: string, id?: string) {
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
