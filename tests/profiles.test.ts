import { beforeEach, expect, test, vi } from "vitest";
import {
  active,
  addProfile,
  base,
  deleteProfile,
  listProfiles,
  progress,
  renameProfile,
  sanitizeFilename,
  snapshot,
} from "#lib/profiles.ts";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", createMemoryStorage());
});

test("recovers gracefully from corrupt profile lists", () => {
  localStorage.setItem("hades1:profiles", "{not json");
  expect(listProfiles("hades1")).toEqual([base]);
  localStorage.setItem("hades1:profiles", JSON.stringify(["bad", { id: "" }]));
  expect(listProfiles("hades1")).toEqual([base]);
  expect(active("hades1")).toEqual(base);
});

test("creates, isolates, renames, and deletes profiles safely", () => {
  progress.setItem(
    "hades2:unlocked-keepsakes",
    JSON.stringify(["Silver Wheel"]),
  );
  const p = addProfile("hades2", "  Speedrun  ", {
    "unlocked-keepsakes": JSON.stringify(["Moon Beam"]),
    "tool-statuses": JSON.stringify({ "Crescent Pick": "upgraded" }),
    "pet-bond-levels": JSON.stringify({ Frinos: 2 }),
  });
  expect(p.name).toBe("Speedrun");
  expect(() => addProfile("hades2", "Speedrun")).toThrow();
  expect(() => addProfile("hades2", "   ")).toThrow();
  expect(() => addProfile("hades2", "a".repeat(41))).toThrow();

  localStorage.setItem("hades2:active", p.id);
  expect(progress.getItem("hades2:unlocked-keepsakes")).toBe('["Moon Beam"]');
  expect(snapshot("hades2", base).values["unlocked-keepsakes"]).toBe(
    '["Silver Wheel"]',
  );

  const renamed = renameProfile("hades2", p.id, "  High Fear  ");
  expect(renamed.name).toBe("High Fear");
  expect(active("hades2").name).toBe("High Fear");
  expect(() => renameProfile("hades2", base.id, "Nope")).toThrow();

  expect(() => deleteProfile("hades2", base.id)).toThrow();
  deleteProfile("hades2", p.id);
  expect(active("hades2")).toEqual(base);
  expect(localStorage.getItem(`${p.id}:hades2:unlocked-keepsakes`)).toBeNull();
  expect(progress.getItem("hades2:unlocked-keepsakes")).toBe(
    '["Silver Wheel"]',
  );
});

test("validates imported save fields strictly", () => {
  expect(() =>
    addProfile("hades1", "BadPlan", { plan: "not-a-plan" }),
  ).toThrow();
  expect(() =>
    addProfile("hades2", "BadTool", {
      "tool-statuses": JSON.stringify({ "Crescent Pick": "broken" }),
    }),
  ).toThrow();
  expect(() =>
    addProfile("hades2", "BadBond", {
      "pet-bond-levels": JSON.stringify({ Frinos: 99 }),
    }),
  ).toThrow();
  expect(() =>
    addProfile("hades2", "BadFilter", { "keepsakes-filter": "weird" }),
  ).toThrow();
  expect(sanitizeFilename("My Run / 32 Heat!")).toBe("my-run-32-heat");
  expect(sanitizeFilename("   ")).toBe("profile");
});
