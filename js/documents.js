import { getData, saveData } from './storage.js';
export function saveDocument(title, content, id = null) {
  const cleanTitle = title.trim();
  if (!cleanTitle || !content.trim()) return null;
  const now = new Date().toISOString();
  if (id) {
    const found = getData().documents.find(doc => doc.id === id);
    if (found) { found.title = cleanTitle; found.content = content; found.updatedAt = now; saveData(); return found; }
  }
  const doc = { id: crypto.randomUUID(), title: cleanTitle, content, createdAt: now, updatedAt: now };
  getData().documents.unshift(doc); saveData(); return doc;
}
export function deleteDocument(id) { getData().documents = getData().documents.filter(doc => doc.id !== id); return saveData(); }
export function getDocument(id) { return getData().documents.find(doc => doc.id === id) || null; }
