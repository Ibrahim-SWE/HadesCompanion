import { afterEach, expect, test, vi } from "vitest";

vi.mock("$app/manifest", () => ({
  immutable: [{ path: "/chunk.js" }],
  assets: [],
  prerendered: [{ path: "/hades1" }, { path: "/hades2" }],
}));
vi.mock("$app/env", () => ({ version: "new" }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function worker(failure = false) {
  const handlers = new Map<
    string,
    (event: { waitUntil: (task: Promise<void>) => void }) => void
  >();
  const skipWaiting = vi.fn();
  const claim = vi.fn();
  const remove = vi.fn();
  const put = vi.fn();
  vi.stubGlobal("self", {
    skipWaiting,
    clients: { claim },
    addEventListener: (
      type: string,
      handler: Parameters<typeof handlers.set>[1],
    ) => handlers.set(type, handler),
  });
  vi.stubGlobal("caches", {
    open: async () => ({ put }),
    delete: remove,
    keys: async () => [
      "other",
      "companion-offline-old",
      "companion-offline-new",
    ],
  });
  vi.stubGlobal("fetch", async (path: string) => ({
    ok: !failure || path !== "/hades1",
  }));
  // Load at runtime so the worker keeps its own WebWorker tsconfig.
  const entry = "../src/service-worker/index.ts";
  await import(entry);
  function dispatch(type: string) {
    return new Promise<void>((resolve, reject) =>
      handlers.get(type)!({ waitUntil: (task) => task.then(resolve, reject) }),
    );
  }
  return { dispatch, skipWaiting, claim, remove, put };
}

test("new downloads keep the current offline bundle until activation", async () => {
  const sw = await worker();
  await sw.dispatch("install");
  expect(sw.put).toHaveBeenCalledTimes(3);
  expect(sw.skipWaiting).not.toHaveBeenCalled();
  expect(sw.remove).not.toHaveBeenCalled();
  await sw.dispatch("activate");
  expect(sw.remove.mock.calls).toEqual([["companion-offline-old"]]);
  expect(sw.claim).toHaveBeenCalledOnce();
});

test("failed updates only remove the incomplete download", async () => {
  const sw = await worker(true);
  await expect(sw.dispatch("install")).rejects.toThrow("/hades1");
  expect(sw.remove.mock.calls).toEqual([["companion-offline-new"]]);
  expect(sw.claim).not.toHaveBeenCalled();
});
