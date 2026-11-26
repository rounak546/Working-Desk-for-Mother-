const KEY = 'maasDigitalDesk.v1';
const emptyData = () => ({ version: 1, language: 'en', shopping: {}, documents: [], resources: [], voiceDraft: '' });

export function loadData() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyData();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyData();
    return {
      ...emptyData(), ...parsed,
      shopping: parsed.shopping && typeof parsed.shopping === 'object' ? parsed.shopping : {},
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      resources: Array.isArray(parsed.resources) ? parsed.resources : []
    };
  } catch (error) {
    console.error('Could not load saved data:', error);
    return emptyData();
  }
}

let data = loadData();
export function getData() { return data; }
export function saveData() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch (error) { console.error('Could not save data:', error); return false; }
}
export function updateData(updater) { updater(data); return saveData(); }
export function replaceData(next) { data = next; return saveData(); }
export function resetData() { data = emptyData(); localStorage.removeItem(KEY); return data; }
export function validateBackup(value) {
  return !!value && typeof value === 'object' && value.version === 1 &&
    !!value.shopping && typeof value.shopping === 'object' &&
    Array.isArray(value.documents) && Array.isArray(value.resources);
}
export function storageKey() { return KEY; }
