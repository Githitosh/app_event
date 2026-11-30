/* store.mjs: what the app keeps, written to the device.

   Everything the app knows lives on the device and nowhere else: there is no server. The page keeps it
   in memory and hands each piece here to be written; this module only makes sure that pieces are
   written one after another, that a piece changed twice while the device was busy is written once (the
   later one), and that what did not change is not written again.

   A backend is where the pieces go: { get(key) → string | null, set(key, text), remove(key) }, all
   answering later (promises). In the app that is the phone's own storage (app/native.mjs: Capacitor
   Preferences, which is UserDefaults on an iPhone and SharedPreferences on Android, and the app's own
   folder for the bulky pieces); in the tests it is a Map. Not the web view's localStorage: an iPhone may
   clear that when it runs short of room, and a browser clears it after seven days without a visit. */

export function createStore(backend, onError = () => {}) {
  const written = new Map();   // key → the text the device holds
  const waiting = new Map();   // key → the text to write next (null: to remove)
  let busy = null;

  async function drain() {
    while (waiting.size) {
      const [key, text] = waiting.entries().next().value;
      waiting.delete(key);
      try {
        if (text == null) await backend.remove(key); else await backend.set(key, text);
        if (text == null) written.delete(key); else written.set(key, text);
      } catch (e) { onError(e, key); }
    }
    busy = null;
  }
  const kick = () => (busy || (busy = drain()));

  return {
    /* The piece kept under a key, or `otherwise` when there is none or it cannot be read. */
    async get(key, otherwise = null) {
      try {
        const text = await backend.get(key);
        if (text == null) return otherwise;
        written.set(key, text);
        return JSON.parse(text);
      } catch (e) { return otherwise; }
    },
    set(key, value) {
      const text = JSON.stringify(value);
      if (waiting.has(key) ? waiting.get(key) === text : written.get(key) === text) return;
      waiting.set(key, text);
      kick();
    },
    remove(key) {
      waiting.set(key, null);
      kick();
    },
    /* Answers when everything handed over so far is on the device. */
    flush: () => busy || Promise.resolve(),
  };
}

/* Several backends as one: `pick(key)` says which backend a key belongs to. */
export const routed = (pick, backends) => ({
  get: key => backends[pick(key)].get(key),
  set: (key, text) => backends[pick(key)].set(key, text),
  remove: key => backends[pick(key)].remove(key),
});

/* A backend that forgets when the page is closed: for the tests, and for a sample that must leave no trace. */
export const memory = (map = new Map()) => ({
  get: async key => (map.has(key) ? map.get(key) : null),
  set: async (key, text) => { map.set(key, text); },
  remove: async key => { map.delete(key); },
  map,
});
