export type Appearance = "dark" | "light";

const colors = {
  embers: { dark: "#0a0709", light: "#faf4ea" },
  moon: { dark: "#07110b", light: "#f0f6f0" },
  chooser: { dark: "#090c0c", light: "#f5f0e6" },
};

const key = "theme";
const meta = (name: string) =>
  document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);

class AppearanceStore {
  mode = $state<Appearance>("dark");
  toggleLabel = $derived(
    this.mode === "light" ? "Switch to dark theme" : "Switch to light theme",
  );

  // app.html applies the saved scheme before CSS loads. Adopt that same
  // value on mount, including when storage access is blocked.
  init() {
    this.mode = meta("color-scheme")?.content === "light" ? "light" : "dark";
    const sync = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return;
      if (event.storageArea !== window.localStorage) return;
      this.apply(event.newValue === "light" ? "light" : "dark");
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }

  private apply(mode: Appearance) {
    this.mode = mode;
    const scheme = meta("color-scheme");
    if (scheme) scheme.content = mode;
  }

  syncBrowserColor(palette: keyof typeof colors) {
    const color = meta("theme-color");
    if (color) color.content = colors[palette][this.mode];
  }

  toggle() {
    this.apply(this.mode === "dark" ? "light" : "dark");
    try {
      localStorage.setItem(key, this.mode);
    } catch {
      /* Preference still applies for this session. */
    }
  }
}

export const appearance = new AppearanceStore();
