(() => {
  "use strict";
  const KEY = "myday-data-v1";
  const DB_NAME = "myday-local";
  const DB_VERSION = 1;
  const STORE_NAME = "snapshots";

  function defaults() {
    return { version: 1, tasks: [], notes: [], settings: { theme: "light", pin: "" } };
  }

  function parse(raw) {
    if (!raw) return defaults();
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object") throw new Error("Повреждённые данные");
    const base = defaults();
    return {
      version: 1,
      tasks: Array.isArray(value.tasks) ? value.tasks : [],
      notes: Array.isArray(value.notes) ? value.notes : [],
      settings: { ...base.settings, ...(value.settings || {}) }
    };
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB недоступна"));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Не удалось открыть IndexedDB"));
    });
  }

  async function readBackup() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get("current");
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
        request.transaction.oncomplete = () => db.close();
      });
    } catch (error) {
      console.warn("Не удалось прочитать копию IndexedDB:", error);
      return null;
    }
  }

  async function load() {
    let local;
    try {
      const raw = localStorage.getItem(KEY);
      local = raw ? parse(raw) : null;
    } catch (error) {
      console.error("Не удалось прочитать localStorage:", error);
      local = null;
    }
    const backup = await readBackup();
    if (local) return local;
    if (backup) {
      const recovered = parse(JSON.stringify(backup));
      localStorage.setItem(KEY, JSON.stringify(recovered));
      return recovered;
    }
    return defaults();
  }

  async function save(data) {
    const snapshot = JSON.stringify(data);
    let localError = null;
    try {
      localStorage.setItem(KEY, snapshot);
    } catch (error) {
      console.error("Не удалось сохранить данные в localStorage:", error);
      localError = error;
    }
    let backupError = null;
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).put(data, "current");
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error("Не удалось сохранить копию"));
        transaction.onabort = () => reject(transaction.error || new Error("Сохранение копии отменено"));
      });
      db.close();
    } catch (error) {
      console.warn("Не удалось обновить копию IndexedDB:", error);
      backupError = error;
    }
    if (localError && backupError) throw new Error("Не удалось сохранить данные ни в localStorage, ни в IndexedDB");
    if (localError) throw new Error("Данные сохранены в IndexedDB, но не удалось обновить localStorage");
    if (backupError) console.warn("Основная копия сохранена в localStorage; резервная копия недоступна.");
  }

  window.MyDayStore = { load, save, defaults };
})();
