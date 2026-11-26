import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.localStorage = {
  getItem: key => memory.has(key) ? memory.get(key) : null,
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: key => memory.delete(key)
};

const storage = await import('../js/storage.js');
const shopping = await import('../js/shopping.js');
const docs = await import('../js/documents.js');

test('storage starts with safe empty defaults and persists changes', () => {
  assert.deepEqual(storage.getData().documents, []);
  storage.getData().language = 'bn';
  assert.equal(storage.saveData(), true);
  assert.equal(JSON.parse(memory.get(storage.storageKey())).language, 'bn');
});

test('shopping supports add, update, remove and monthly reuse', () => {
  const previous = '2026-10', current = '2026-11';
  assert.equal(shopping.previousMonthKey('2026-01'), '2025-12');
  shopping.addItem(previous, { name: 'Rice', quantity: '5 kg', category: 'groceries' });
  const item = shopping.getMonthItems(previous)[0];
  assert.equal(item.purchased, false);
  shopping.updateItem(previous, item.id, { purchased: true });
  assert.equal(shopping.getMonthItems(previous)[0].purchased, true);
  assert.equal(shopping.reuseItems(previous, current), true);
  assert.equal(shopping.getMonthItems(current).length, 1);
  assert.equal(shopping.getMonthItems(current)[0].purchased, false);
  shopping.removeItem(current, shopping.getMonthItems(current)[0].id);
  assert.equal(shopping.getMonthItems(current).length, 0);
});

test('documents can be created, updated and deleted', () => {
  const created = docs.saveDocument('Notice', 'Meeting on Monday');
  assert.ok(created?.id);
  docs.saveDocument('Updated notice', 'Meeting on Tuesday', created.id);
  assert.equal(docs.getDocument(created.id).title, 'Updated notice');
  docs.deleteDocument(created.id);
  assert.equal(docs.getDocument(created.id), null);
});

test('backup shape validation rejects unrelated JSON', () => {
  assert.equal(storage.validateBackup({ version: 1 }), false);
  assert.equal(storage.validateBackup({ version: 1, shopping: {}, documents: [], resources: [] }), true);
});
