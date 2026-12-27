import { browser } from "$app/env";

export type Appearance = "dark" | "light";

const STORAGE_KEY = "theme";

function readStored(): Appearance {
  if (!browser) return "dark";
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function applyMeta(mode: Appearance) {
  if (!browser) return;
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (meta) meta.content = mode;
}

class AppearanceStore {
  mode = $state<Appearance>("dark");

  init() {
    this.mode = readStored();
    applyMeta(this.mode);
    if (!browser) return () => {};
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) {
        this.mode = readStored();
        applyMeta(this.mode);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }

  set(next: Appearance) {
    this.mode = next;
    applyMeta(next);
    if (!browser) return;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* Preference still applies for this session */
    }
  }

  toggle() {
    this.set(this.mode === "dark" ? "light" : "dark");
  }
}

export const appearance = new AppearanceStore();
