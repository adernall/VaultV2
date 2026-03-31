// ===== VAULT DB - IndexedDB wrapper =====
const DB_NAME = 'VaultDB';
const DB_VERSION = 1;
let db = null;

function initDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('files')) {
        const fs = d.createObjectStore('files', { keyPath: 'id' });
        fs.createIndex('name', 'name'); fs.createIndex('type', 'type'); fs.createIndex('uploadedAt', 'uploadedAt');
      }
      if (!d.objectStoreNames.contains('collections')) {
        const cs = d.createObjectStore('collections', { keyPath: 'id' });
        cs.createIndex('parentId', 'parentId');
      }
      if (!d.objectStoreNames.contains('settings')) {
        d.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });
}

// FILES
function saveFile(fileObj) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').put(fileObj).onsuccess = (e) => resolve(e.target.result);
    tx.onerror = () => reject(tx.error);
  });
}
function getAllFiles() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readonly');
    const req = tx.objectStore('files').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function getFile(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readonly');
    const req = tx.objectStore('files').get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function deleteFile(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').delete(id).onsuccess = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
function updateFile(fileObj) { return saveFile(fileObj); }

// COLLECTIONS
function saveCollection(coll) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('collections', 'readwrite');
    tx.objectStore('collections').put(coll).onsuccess = (e) => resolve(e.target.result);
    tx.onerror = () => reject(tx.error);
  });
}
function getAllCollections() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('collections', 'readonly');
    const req = tx.objectStore('collections').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function deleteCollection(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('collections', 'readwrite');
    tx.objectStore('collections').delete(id).onsuccess = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// SETTINGS
function getSetting(key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readonly');
    const req = tx.objectStore('settings').get(key);
    req.onsuccess = () => resolve(req.result ? req.result.value : null);
    req.onerror = () => reject(req.error);
  });
}
function setSetting(key, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readwrite');
    tx.objectStore('settings').put({ key, value }).onsuccess = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
function deleteSetting(key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readwrite');
    tx.objectStore('settings').delete(key).onsuccess = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
async function clearAllData() {
  for (const store of ['files', 'collections']) {
    await new Promise((res, rej) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear().onsuccess = res;
      tx.onerror = rej;
    });
  }
}
async function getStorageEstimate() {
  if (navigator.storage && navigator.storage.estimate) {
    const { usage, quota } = await navigator.storage.estimate();
    return { usage, quota };
  }
  return null;
}
