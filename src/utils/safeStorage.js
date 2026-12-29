function createMemoryStore() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

function createSafeAdapter(storageGetter) {
  const memoryFallback = createMemoryStore();

  function getNativeStorage() {
    try {
      if (typeof window === 'undefined') return null;
      const native = storageGetter();
      if (!native) return null;
      return native;
    } catch {
      return null;
    }
  }

  function isAvailable() {
    try {
      const native = getNativeStorage();
      if (!native) return false;
      const probeKey = '__cn_storage_probe__';
      native.setItem(probeKey, '1');
      native.removeItem(probeKey);
      return true;
    } catch {
      return false;
    }
  }

  function getItem(key, fallback = null) {
    try {
      const native = getNativeStorage();
      if (native) {
        const val = native.getItem(key);
        if (val !== null) return val;
      }
    } catch {
      // Fall back to in-memory store when storage access throws SecurityError
    }
    const memVal = memoryFallback.getItem(key);
    return memVal !== null ? memVal : fallback;
  }

  function setItem(key, value) {
    const str = String(value);
    memoryFallback.setItem(key, str);
    try {
      const native = getNativeStorage();
      if (native) {
        native.setItem(key, str);
        return true;
      }
    } catch {
      // SecurityError or QuotaExceededError: keep in-memory fallback without crashing
    }
    return false;
  }

  function removeItem(key) {
    memoryFallback.removeItem(key);
    try {
      const native = getNativeStorage();
      if (native) native.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  }

  function getJSON(key, fallback = null) {
    const raw = getItem(key, null);
    if (raw === null || raw === undefined || raw === '') return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      // Recover from malformed JSON by clearing the corrupted entry
      removeItem(key);
      return fallback;
    }
  }

  function setJSON(key, value) {
    try {
      return setItem(key, JSON.stringify(value));
    } catch {
      return false;
    }
  }

  return {
    isAvailable,
    getItem,
    setItem,
    removeItem,
    getJSON,
    setJSON,
  };
}

export const safeLocalStorage = createSafeAdapter(() => window.localStorage);
export const safeSessionStorage = createSafeAdapter(() => window.sessionStorage);
