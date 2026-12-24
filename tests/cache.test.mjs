import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { fromStorage } from "../services/cache.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "./cache") return nextResolve("./cache.ts", context);
    return nextResolve(specifier, context);
  },
});
const { getManagerData, getPicksData } = await import("../services/index.ts");

class MemoryStorage {
  data = new Map();
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, String(value)); }
  removeItem(key) { this.data.delete(key); }
}

function setup(response) {
  const storage = new MemoryStorage();
  let calls = 0;
  globalThis.localStorage = storage;
  globalThis.fetch = async () => {
    calls++;
    return { ok: true, json: async () => response };
  };
  return { storage, calls: () => calls };
}

test("manager cache round-trips Unicode and emoji without a second request", async () => {
  const manager = { name: "Łukasz Dvořák", team: "⚽ 日本 🇮🇩", nested: [{ text: "é" }] };
  const { storage, calls } = setup(manager);
  assert.deepEqual(await getManagerData(7), manager);
  assert.deepEqual(await getManagerData(7), manager);
  assert.equal(calls(), 1);
  assert.ok(storage.getItem("manager/7").startsWith("fpl-json-v2:"));
});

test("legacy and corrupt cached values are replaced without touching the manager ID", async () => {
  const payload = { picks: [{ element: 1 }] };
  const { storage, calls } = setup(payload);
  storage.setItem("manager_id_stored", "123");
  storage.setItem("picks/123/10", "legacy-compressed-value");
  storage.setItem("expired_data_storage:picks/123/10", Date.now() + 60_000);
  assert.deepEqual(await getPicksData(123, 10), payload);
  assert.equal(storage.getItem("manager_id_stored"), "123");
  assert.equal(calls(), 1);
  storage.setItem("picks/123/10", "fpl-json-v2:{broken json");
  assert.deepEqual(await getPicksData(123, 10), payload);
  assert.equal(calls(), 2);
});

test("expired cache refetches and refreshes the expiration", async () => {
  const { storage, calls } = setup({ value: "new" });
  storage.setItem("fixtures", 'fpl-json-v2:{"value":"old"}');
  storage.setItem("expired_data_storage:fixtures", Date.now() - 1);
  assert.deepEqual(await fromStorage("fixtures", "/fixtures", 5), { value: "new" });
  assert.equal(calls(), 1);
  assert.ok(Number(storage.getItem("expired_data_storage:fixtures")) > Date.now() + 4 * 60_000);
  assert.deepEqual(await fromStorage("fixtures", "/fixtures", 5), { value: "new" });
  assert.equal(calls(), 1);
});

test("successful fetch still returns data when storage is full or unavailable", async () => {
  const { storage } = setup({ name: "Łukasz" });
  storage.setItem = () => { throw new Error("quota exceeded"); };
  assert.deepEqual(await fromStorage("manager/1", "/manager/1"), { name: "Łukasz" });
  assert.equal(storage.getItem("manager/1"), null);
  globalThis.localStorage = { getItem() { throw new Error("storage disabled"); } };
  assert.deepEqual(await fromStorage("manager/1", "/manager/1"), { name: "Łukasz" });
  delete globalThis.localStorage;
  assert.deepEqual(await fromStorage("manager/1", "/manager/1"), { name: "Łukasz" });
});

test("failed HTTP, malformed response, and network error retain error result", async () => {
  const { storage } = setup({});
  globalThis.fetch = async () => ({ ok: false });
  assert.deepEqual(await fromStorage("manager/1", "/manager/1"), { error: true });
  globalThis.fetch = async () => ({ ok: true, json: async () => { throw new SyntaxError("invalid json"); } });
  assert.deepEqual(await fromStorage("manager/1", "/manager/1"), { error: true });
  globalThis.fetch = async () => { throw new Error("offline"); };
  assert.deepEqual(await fromStorage("manager/1", "/manager/1"), { error: true });
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ error: true }) });
  assert.deepEqual(await fromStorage("manager/1", "/manager/1"), { error: true });
  assert.equal(storage.getItem("manager/1"), null);
});

test("partial cache writes and cleanup errors do not hide the fetched response", async () => {
  const { storage } = setup({ value: 1 });
  const setItem = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key.startsWith("expired_data_storage:")) throw new Error("quota exceeded");
    setItem(key, value);
  };
  assert.deepEqual(await fromStorage("fixtures", "/fixtures"), { value: 1 });
  assert.equal(storage.getItem("fixtures"), null);
  storage.removeItem = () => { throw new Error("storage disabled"); };
  assert.deepEqual(await fromStorage("fixtures", "/fixtures"), { value: 1 });
});
