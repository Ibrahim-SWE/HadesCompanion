import { progress, type Game } from "./profile-storage.ts";

export type UnlockFilter = "all" | "locked" | "unlocked";

export type ParseResult<T> = { ok: true; value: T } | { ok: false };

export function readStringArray(key: string): ParseResult<string[]> {
  try {
    const raw = progress.getItem(key);
    if (!raw) return { ok: true, value: [] };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { ok: false };
    return {
      ok: true,
      value: parsed.filter((v): v is string => typeof v === "string"),
    };
  } catch {
    return { ok: false };
  }
}

export function readUnlockFilter(
  key: string,
): ParseResult<UnlockFilter | null> {
  try {
    const raw = progress.getItem(key);
    if (raw === "all" || raw === "locked" || raw === "unlocked") {
      return { ok: true, value: raw };
    }
    if (!raw) return { ok: true, value: "all" };
    return { ok: true, value: null };
  } catch {
    return { ok: false };
  }
}

export function readEnumRecord<T extends string>(
  key: string,
  allowed: readonly T[],
): ParseResult<Record<string, T>> {
  try {
    const raw = progress.getItem(key);
    if (!raw) return { ok: true, value: {} };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false };
    }
    const cleaned: Record<string, T> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && allowed.includes(v as T)) {
        cleaned[k] = v as T;
      }
    }
    return { ok: true, value: cleaned };
  } catch {
    return { ok: false };
  }
}

export function readBoundedIntRecord(
  key: string,
  min: number,
  max: number,
): ParseResult<Record<string, number>> {
  try {
    const raw = progress.getItem(key);
    if (!raw) return { ok: true, value: {} };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false };
    }
    const cleaned: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "number" && v >= min && v <= max) {
        cleaned[k] = Math.floor(v);
      }
    }
    return { ok: true, value: cleaned };
  } catch {
    return { ok: false };
  }
}

export function writeProgress(key: string, value: string): void {
  try {
    progress.setItem(key, value);
  } catch {
    /* Storage unavailable */
  }
}

export function watchProgressStorage(
  game: Game,
  keys: readonly string[],
  onChange: () => void,
): () => void {
  const activeKey = `${game}:active`;
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === activeKey || keys.some((k) => e.key!.endsWith(k))) {
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
