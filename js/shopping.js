import { getData, saveData } from './storage.js';

export const categories = ['groceries', 'vegetables', 'household', 'toiletries', 'other'];
export function monthKey(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; }
export function previousMonthKey(key) {
  const [year, month] = key.split('-').map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}
export function getMonthItems(key) { return getData().shopping[key] || []; }
export function addItem(key, item) {
  if (!getData().shopping[key]) getData().shopping[key] = [];
  getData().shopping[key].push({ id: crypto.randomUUID(), name: item.name.trim(), quantity: item.quantity.trim(), category: item.category, purchased: false });
  return saveData();
}
export function updateItem(key, id, changes) {
  const item = getMonthItems(key).find(entry => entry.id === id);
  if (!item) return false;
  Object.assign(item, changes); return saveData();
}
export function removeItem(key, id) {
  getData().shopping[key] = getMonthItems(key).filter(item => item.id !== id); return saveData();
}
export function createFreshList(key) { getData().shopping[key] = []; return saveData(); }
export function reuseItems(fromKey, toKey) {
  const source = getMonthItems(fromKey);
  if (!source.length) return false;
  if (!getData().shopping[toKey]) getData().shopping[toKey] = [];
  const existing = new Set(getMonthItems(toKey).map(item => `${item.name.toLocaleLowerCase()}|${item.quantity.toLocaleLowerCase()}`));
  source.forEach(item => {
    const signature = `${item.name.toLocaleLowerCase()}|${item.quantity.toLocaleLowerCase()}`;
    if (!existing.has(signature)) getData().shopping[toKey].push({ ...item, id: crypto.randomUUID(), purchased: false });
  });
  return saveData();
}
