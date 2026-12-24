const CACHE_PREFIX = "fpl-json-v2:";
const EXPIRY_PREFIX = "expired_data_storage:";

function removeEntry(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
    storage.removeItem(`${EXPIRY_PREFIX}${key}`);
  } catch {
    // Storage can be disabled or become unavailable between operations.
  }
}

/** Fetch and cache JSON without making localStorage a prerequisite for the request. */
export async function fromStorage(key: string, url: string, holdTime = 3): Promise<any> {
  let storage: Storage | undefined;
  try {
    storage = typeof localStorage === "undefined" ? undefined : localStorage;
    if (storage) {
      const cached = storage.getItem(key);
      const expiry = Number(storage.getItem(`${EXPIRY_PREFIX}${key}`));
      if (cached?.startsWith(CACHE_PREFIX) && Number.isFinite(expiry) && expiry > Date.now()) {
        try {
          return JSON.parse(cached.slice(CACHE_PREFIX.length));
        } catch {
          // Corrupt cache is discarded and fetched again below.
        }
      }
      // Legacy LZW cache cannot reliably represent Unicode, so do not decode it.
      if (cached !== null || expiry) removeEntry(storage, key);
    }
  } catch {
    storage = undefined;
  }

  let response: any;
  try {
    const result = await fetch(url);
    response = result.ok ? await result.json() : null;
    if (!response || response.error) {
      if (storage) removeEntry(storage, key);
      return { error: true };
    }
  } catch {
    if (storage) removeEntry(storage, key);
    return { error: true };
  }

  if (storage) {
    try {
      storage.setItem(key, CACHE_PREFIX + JSON.stringify(response));
      storage.setItem(`${EXPIRY_PREFIX}${key}`, String(Date.now() + 60_000 * holdTime));
    } catch {
      // A full or disabled cache should not discard a successful API response.
      removeEntry(storage, key);
    }
  }
  return response;
}
