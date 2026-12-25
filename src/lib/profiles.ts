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
export const base = { name: "Default", id: "default" };

export function listProfiles(game: Game): Profile[] {
  const raw = localStorage.getItem(game + ":profiles");
  return raw ? JSON.parse(raw) : [base];
}
export function active(game: Game) {
  return (
    listProfiles(game).find(
      (p) => p.id === localStorage.getItem(game + ":active"),
    ) ?? base
  );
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
export function addProfile(
  game: Game,
  name: string,
  values: Record<string, unknown> = {},
) {
  const profiles = listProfiles(game);
  if (
    !name.trim() ||
    name.length > 40 ||
    profiles.some((p) => p.name === name.trim())
  )
    throw new Error("Choose a unique name up to 40 characters.");
  const profile = { name: name.trim(), id: crypto.randomUUID() };
  for (const k of keys[game]) {
    const value = values[k];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string" || value.length > 150000)
      throw new Error("Invalid save field.");
    if (k.endsWith("-filter")) {
      if (!["all", "locked", "unlocked"].includes(value))
        throw new Error("Invalid filter.");
    } else if (k !== "plan") {
      const parsed = JSON.parse(value);
      if (k.startsWith("unlocked")) {
        if (
          !Array.isArray(parsed) ||
          !parsed.every((x) => typeof x === "string")
        )
          throw new Error("Invalid unlock data.");
      } else if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        throw new Error("Invalid progress data.");
    }
  }
  for (const k of keys[game]) {
    const value = values[k];
    if (typeof value === "string")
      localStorage.setItem(scoped(game + ":" + k, profile.id), value);
  }
  localStorage.setItem(
    game + ":profiles",
    JSON.stringify([...profiles, profile]),
  );
  return profile;
}
// Leave the original seven keys in place. Create a separately stored recovery copy once.
export async function backupLegacy() {
  const data = snapshot("hades2", base);
  if (!Object.values(data.values).some((v) => v !== null)) return;
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("hades-companion", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("backups");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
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
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
