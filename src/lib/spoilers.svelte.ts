import { browser } from "$app/env";

const STORAGE_KEY = "spoilers";

type StoredState = {
  show: boolean;
  answered: boolean;
};

function readStored(): StoredState {
  if (!browser) return { show: false, answered: true };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "show") return { show: true, answered: true };
    if (raw === "hide") return { show: false, answered: true };
    return { show: false, answered: false };
  } catch {
    return { show: false, answered: true };
  }
}

class SpoilerPrefsStore {
  ready = $state(false);
  show = $state(false);
  answered = $state(true);

  get needsPrompt(): boolean {
    return this.ready && !this.answered;
  }

  init() {
    const stored = readStored();
    this.show = stored.show;
    this.answered = stored.answered;
    this.ready = true;
    if (!browser) return () => {};
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) {
        const next = readStored();
        this.show = next.show;
        this.answered = next.answered;
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }

  set(show: boolean) {
    this.show = show;
    this.answered = true;
    if (!browser) return;
    try {
      localStorage.setItem(STORAGE_KEY, show ? "show" : "hide");
    } catch {
      /* Preference still applies for this session */
    }
  }
}

export const spoilerPrefs = new SpoilerPrefsStore();
