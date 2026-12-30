import { afterEach, expect, test, vi } from "vitest";

vi.mock("$app/manifest", () => ({
  immutable: [{ path: "/chunk.js" }],
  assets: [{ path: "/og/home.jpg" }],
  prerendered: [{ path: "/hades1" }, { path: "/hades2" }],
}));
vi.mock("$app/env", () => ({ version: "new" }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function worker(failure = false) {
  type WorkerEvent = {
    waitUntil: (task: Promise<void>) => void;
    request?: Request;
    respondWith?: (response: Promise<Response>) => void;
  };
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const skipWaiting = vi.fn();
  const claim = vi.fn();
  const remove = vi.fn();
  const put = vi.fn(async () => {});
  const match = vi.fn();
  const open = vi.fn(async () => ({ put, match }));
  vi.stubGlobal("self", {
    location: { origin: "https://example.com" },
    skipWaiting,
    clients: { claim },
    addEventListener: (
      type: string,
      handler: Parameters<typeof handlers.set>[1],
    ) => handlers.set(type, handler),
  });
  vi.stubGlobal("caches", {
    open,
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
  function requestPage() {
    return new Promise<Response>((resolve) => {
      handlers.get("fetch")!({
        request: new Request("https://example.com/hades1?build=shared"),
        respondWith: resolve,
        waitUntil: () => {},
      });
    });
  }
  return {
    dispatch,
    skipWaiting,
    claim,
    remove,
    put,
    open,
    match,
    requestPage,
  };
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

test.each(["open", "match", "put"] as const)(
  "a cache %s failure cannot block a successful network response",
  async (operation) => {
    const sw = await worker();
    sw[operation].mockRejectedValueOnce(new Error("Storage unavailable"));
    vi.stubGlobal("fetch", async () => new Response("Network page"));
    const response = await sw.requestPage();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Network page");
  },
);

test("offline deep links use cached pages and report genuinely missing content", async () => {
  const sw = await worker();
  const network = vi.fn().mockRejectedValue(new Error("Offline"));
  vi.stubGlobal("fetch", network);
  sw.match.mockResolvedValueOnce(new Response("Cached page"));
  expect(await (await sw.requestPage()).text()).toBe("Cached page");
  expect(sw.match).toHaveBeenCalledWith("/hades1");
  expect(network).not.toHaveBeenCalled();
  expect((await sw.requestPage()).status).toBe(503);
});
