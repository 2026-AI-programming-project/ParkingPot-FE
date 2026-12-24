const memory = new Map();
const storage = () => {
  try { return typeof window === "undefined" ? null : window.sessionStorage; }
  catch { return null; }
};

export async function getItemAsync(key) {
  try { return storage()?.getItem(key) ?? memory.get(key) ?? null; }
  catch { return memory.get(key) ?? null; }
}

export async function setItemAsync(key, value) {
  memory.set(key, value);
  try { storage()?.setItem(key, value); } catch { /* Keep the current tab usable. */ }
}

export async function deleteItemAsync(key) {
  memory.delete(key);
  try { storage()?.removeItem(key); } catch { /* Keep the current tab usable. */ }
}
