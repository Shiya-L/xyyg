// Local bookmark storage for favorite campus positions.
// Stored in localStorage under 'xyyg-bookmarks'.

const KEY = 'xyyg-bookmarks';

export function loadBookmarks() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveBookmark(name, x, z, yaw) {
  const list = loadBookmarks();
  const id = Date.now().toString(36);
  list.push({ id, name, x, z, yaw, created: Date.now() });
  localStorage.setItem(KEY, JSON.stringify(list));
  return id;
}

export function removeBookmark(id) {
  const list = loadBookmarks().filter(b => b.id !== id);
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function clearBookmarks() {
  localStorage.removeItem(KEY);
}
