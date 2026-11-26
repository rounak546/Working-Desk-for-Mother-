import { translations } from './translations.js';
import { getData, saveData, replaceData, resetData, validateBackup } from './storage.js';
import { monthKey, previousMonthKey, getMonthItems, addItem, updateItem, removeItem, createFreshList, reuseItems, categories } from './shopping.js';
import { saveDocument, deleteDocument, getDocument } from './documents.js';

let language = getData().language === 'bn' ? 'bn' : 'en';
let currentView = 'home';
let shoppingFilter = 'all';
let editingDocumentId = null;
let toastTimer;
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const t = key => translations[language][key] ?? translations.en[key] ?? key;
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

function showToast(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}
function confirmAction(title, message, confirmLabel = t('delete')) {
  return new Promise(resolve => {
    const dialog = $('#confirmDialog'); $('#dialogTitle').textContent = title; $('#dialogMessage').textContent = message; $('#dialogConfirm').textContent = confirmLabel;
    const finish = value => { dialog.close(); $('#dialogConfirm').removeEventListener('click', yes); $('#dialogCancel').removeEventListener('click', no); dialog.removeEventListener('cancel', cancel); resolve(value); };
    const yes = () => finish(true), no = () => finish(false), cancel = event => { event.preventDefault(); finish(false); };
    $('#dialogConfirm').addEventListener('click', yes); $('#dialogCancel').addEventListener('click', no); dialog.addEventListener('cancel', cancel); dialog.showModal();
  });
}
async function copyText(text) {
  if (!text.trim()) { showToast(t('noText')); return; }
  try { await navigator.clipboard.writeText(text); showToast(t('copied')); }
  catch { showToast(t('copyError')); }
}
function downloadFile(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
}
function applyTranslations() {
  document.documentElement.lang = language;
  document.body.classList.toggle('bengali', language === 'bn');
  $$('[data-i18n]').forEach(el => { const key = el.dataset.i18n; if (t(key) !== key) el.textContent = t(key); });
  $('#dialogCancel').textContent = t('cancel'); $('#dialogConfirm').textContent = t('confirm');
  $$('[data-placeholder]').forEach(el => el.placeholder = t(el.dataset.placeholder));
  $('#languageToggle').textContent = language === 'en' ? 'বাংলা' : 'English';
  $('#languageToggle').setAttribute('aria-label', language === 'en' ? 'বাংলায় বদলান' : 'Switch to English');
  renderNotebookPrompts(); renderDocumentPrompts(); renderShopping(); renderDocuments(); renderResources(); updateDates();
}
function updateDates() {
  const now = new Date(); const locale = language === 'bn' ? 'bn-BD' : 'en-IN';
  $('#topDate').textContent = new Intl.DateTimeFormat(locale, { weekday:'short', day:'numeric', month:'short' }).format(now);
  $('#welcomeDate').textContent = new Intl.DateTimeFormat(locale, { weekday:'long', day:'numeric', month:'long', year:'numeric' }).format(now);
}
function navigate(view) {
  if (!$('#view-' + view)) view = 'home'; currentView = view;
  $$('.view').forEach(section => section.classList.toggle('active', section.id === `view-${view}`));
  $$('[data-nav]').forEach(button => button.classList.toggle('active', button.dataset.nav === view));
  if (view === 'shopping') renderShopping(); if (view === 'documents') renderDocuments(); if (view === 'resources') renderResources();
  window.location.hash = view === 'home' ? '' : view;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
$$('[data-nav]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.nav)));
$('#languageToggle').addEventListener('click', () => { language = language === 'en' ? 'bn' : 'en'; getData().language = language; saveData(); applyTranslations(); });

// Voice workspace
$('#voiceText').value = getData().voiceDraft || '';
$('#voiceText').addEventListener('input', event => { getData().voiceDraft = event.target.value; saveData(); });
$('#voiceCopy').addEventListener('click', () => copyText($('#voiceText').value));
$('#voiceSave').addEventListener('click', () => { getData().voiceDraft = $('#voiceText').value; saveData(); showToast(t('saved')); });
$('#voiceClear').addEventListener('click', async () => { if (await confirmAction(t('clear'), t('clearVoiceConfirm'))) { $('#voiceText').value = ''; getData().voiceDraft = ''; saveData(); showToast(t('cleared')); } });

// NotebookLM prompt cards
function renderPromptCards(container, prompts) {
  $(container).innerHTML = prompts.map(text => `<div class="prompt-item"><p>${escapeHtml(t(text))}</p><button type="button" data-copy-prompt="${encodeURIComponent(t(text))}">${escapeHtml(language === 'bn' ? 'কপি' : 'Copy')}</button></div>`).join('');
  $$('[data-copy-prompt]', $(container)).forEach(button => button.addEventListener('click', () => copyText(decodeURIComponent(button.dataset.copyPrompt))));
}
function renderNotebookPrompts() { renderPromptCards('#notebookPrompts', ['nbPrompt1','nbPrompt2','nbPrompt3','nbPrompt4']); }
const templatePrompts = { email:'templatePromptEmail', notice:'templatePromptNotice', report:'templatePromptReport', lesson:'templatePromptLesson', feedback:'templatePromptFeedback', letter:'templatePromptLetter' };
function renderDocumentPrompts() { renderPromptCards('#documentPrompts', Object.values(templatePrompts)); }

// Document workspace
const templateText = {
 email: 'To: [Recipient]\nSubject: [Subject]\n\nRespected Sir/Madam,\n\n[Write the purpose of this email clearly.]\n\nThank you.\nRegards,\n[Your name]',
 notice: 'NOTICE\nDate: [DD/MM/YYYY]\n\nThis is to inform all [students/parents] that [write the announcement].\nDate: [Date]\nTime: [Time]\nVenue: [Venue]\n\n[Additional instructions]\n\n[Name]\n[Designation]',
 report: 'MEETING REPORT\nDate: [Date]\nVenue: [Venue]\nParticipants: [Names/roles]\n\nPurpose of meeting:\n[Details]\n\nKey discussion points:\n1.\n2.\n\nDecisions and action items:\n1.\n\nPrepared by: [Name]',
 lesson: 'LESSON PLAN\nClass: [Class]\nSubject: [Subject]\nTopic: [Topic]\nDuration: [Duration]\n\nLearning objectives:\n-\n\nTeaching materials:\n-\n\nTeaching steps:\n1. Introduction\n2. Explanation\n3. Student activity\n4. Recap\n\nAssessment: [Questions/activity]',
 feedback: 'STUDENT FEEDBACK\nStudent: [Name]\nClass: [Class]\nDate: [Date]\n\nStrengths:\n[Specific strengths]\n\nNext step:\n[One practical area to practise]\n\nEncouragement:\n[Positive closing]',
 letter: 'To,\n[Recipient / Designation]\n[Institution]\n\nSubject: [Subject]\n\nRespected Sir/Madam,\n\n[State the purpose and relevant details.]\n\nThank you for your consideration.\n\nYours faithfully,\n[Name]\n[Designation]\n[Date]'
};
$('#templateSelect').addEventListener('change', event => { if (event.target.value) { $('#documentText').value = templateText[event.target.value]; $('#documentTitle').value = t(({email:'templateEmail',notice:'templateNotice',report:'templateReport',lesson:'templateLesson',feedback:'templateFeedback',letter:'templateLetter'})[event.target.value]); editingDocumentId = null; } });
$('#saveDocument').addEventListener('click', () => {
  const doc = saveDocument($('#documentTitle').value, $('#documentText').value, editingDocumentId);
  if (!doc) { showToast(t('enterTitle')); return; }
  editingDocumentId = doc.id; renderDocuments(); showToast(t('saved'));
});
$('#copyDocument').addEventListener('click', () => copyText(`${$('#documentTitle').value}\n\n${$('#documentText').value}`));
$('#downloadDocument').addEventListener('click', () => { const title = $('#documentTitle').value.trim() || t('noTitle'); downloadFile(`${title.replace(/[^\p{L}\p{N}-]+/gu, '_')}.txt`, $('#documentText').value); });
$('#newDocument').addEventListener('click', () => { $('#documentTitle').value = ''; $('#documentText').value = ''; $('#templateSelect').value = ''; editingDocumentId = null; });
function renderDocuments() {
  const docs = [...getData().documents].sort((a,b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  $('#savedDocuments').innerHTML = docs.length ? docs.map(doc => `<div class="saved-document"><span class="saved-doc-icon">▧</span><div class="saved-doc-main"><strong>${escapeHtml(doc.title)}</strong><small>${new Date(doc.updatedAt).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-IN')}</small></div><div class="saved-doc-actions"><button class="icon-button" data-open-doc="${doc.id}">${escapeHtml(t('edit'))}</button><button class="icon-button" data-delete-doc="${doc.id}">${escapeHtml(t('delete'))}</button></div></div>`).join('') : emptyState('emptyDocuments','emptyDocumentsSub');
  $$('[data-open-doc]').forEach(button => button.addEventListener('click', () => { const doc = getDocument(button.dataset.openDoc); if (!doc) return; $('#documentTitle').value = doc.title; $('#documentText').value = doc.content; editingDocumentId = doc.id; showToast(t('documentLoaded')); navigate('documents'); }));
  $$('[data-delete-doc]').forEach(button => button.addEventListener('click', async () => { if (await confirmAction(t('delete'), t('confirmDeleteDoc'))) { deleteDocument(button.dataset.deleteDoc); renderDocuments(); showToast(t('documentDeleted')); } }));
}

// Shopping manager
$('#shoppingMonth').value = monthKey();
$('#shoppingMonth').addEventListener('change', renderShopping);
$('#shoppingForm').addEventListener('submit', event => {
  event.preventDefault(); const name = $('#shoppingItem').value.trim(); if (!name) { showToast(t('enterItem')); return; }
  addItem($('#shoppingMonth').value, { name, quantity: $('#shoppingQuantity').value, category: $('#shoppingCategory').value });
  $('#shoppingItem').value = ''; $('#shoppingQuantity').value = ''; $('#shoppingItem').focus(); renderShopping(); showToast(t('itemAdded'));
});
$$('.filter-tab').forEach(button => button.addEventListener('click', () => { shoppingFilter = button.dataset.filter; $$('.filter-tab').forEach(tab => tab.classList.toggle('active', tab === button)); renderShopping(); }));
$('#reuseShopping').addEventListener('click', async () => {
  const key = $('#shoppingMonth').value, prev = previousMonthKey(key);
  if (!getMonthItems(prev).length) { showToast(t('noPrevious')); return; }
  if (await confirmAction(t('reusePrevious'), t('reuseConfirm'), t('confirm'))) { reuseItems(prev, key); renderShopping(); showToast(t('reused')); }
});
$('#newShopping').addEventListener('click', async () => { if (await confirmAction(t('freshList'), t('freshConfirm'), t('confirm'))) { createFreshList($('#shoppingMonth').value); renderShopping(); showToast(t('freshCreated')); } });
$('#copyShopping').addEventListener('click', () => {
  const key = $('#shoppingMonth').value; const items = getMonthItems(key); const heading = `${t('monthLabel')} — ${key}`;
  const lines = items.map(item => `${item.purchased ? '☑' : '☐'} ${item.name}${item.quantity ? ` (${item.quantity})` : ''} — ${t(categoryTranslation(item.category))}`);
  copyText([heading, ...lines].join('\n'));
});
$('#printShopping').addEventListener('click', () => window.print());
function categoryTranslation(category) { return ({groceries:'catGroceries',vegetables:'catVegetables',household:'catHousehold',toiletries:'catToiletries',other:'catOther'})[category] || 'catOther'; }
function renderShopping() {
  const key = $('#shoppingMonth').value || monthKey(); const items = getMonthItems(key);
  $('#remainingCount').textContent = items.filter(item => !item.purchased).length; $('#purchasedCount').textContent = items.filter(item => item.purchased).length;
  const shown = items.filter(item => shoppingFilter === 'all' || (shoppingFilter === 'purchased' ? item.purchased : !item.purchased));
  $('#shoppingList').innerHTML = shown.length ? shown.map(item => `<div class="shopping-item ${item.purchased ? 'done' : ''}"><input class="shopping-check" type="checkbox" aria-label="${escapeHtml(item.name)}" data-toggle-item="${item.id}" ${item.purchased ? 'checked' : ''}><div class="shopping-item-main"><span class="shopping-item-name">${escapeHtml(item.name)}</span><span class="shopping-item-meta">${escapeHtml(item.quantity || '')}</span></div><span class="category-tag">${escapeHtml(t(categoryTranslation(item.category)))}</span><div class="item-actions"><button class="icon-button" data-edit-item="${item.id}" aria-label="${escapeHtml(t('edit'))}">✎</button><button class="icon-button" data-remove-item="${item.id}" aria-label="${escapeHtml(t('delete'))}">×</button></div></div>`).join('') : emptyState('emptyShopping','emptyShoppingSub');
  $$('[data-toggle-item]').forEach(input => input.addEventListener('change', () => { updateItem(key, input.dataset.toggleItem, { purchased: input.checked }); renderShopping(); }));
  $$('[data-edit-item]').forEach(button => button.addEventListener('click', async () => {
    const item = getMonthItems(key).find(entry => entry.id === button.dataset.editItem); if (!item) return;
    const name = prompt(t('editItemPrompt'), item.name); if (name === null) return; if (!name.trim()) { showToast(t('enterItem')); return; }
    const quantity = prompt(t('quantity'), item.quantity); if (quantity === null) return;
    const categoryOptions = categories.map((category, index) => `${index + 1}. ${t(categoryTranslation(category))}`).join('\n');
    const selected = prompt(`${t('category')}\n${categoryOptions}`, String(categories.indexOf(item.category) + 1)); if (selected === null) return;
    const selectedIndex = Number.parseInt(selected, 10) - 1;
    const category = Number.isInteger(selectedIndex) && selectedIndex >= 0 && selectedIndex < categories.length ? categories[selectedIndex] : item.category;
    updateItem(key, item.id, { name: name.trim(), quantity: quantity.trim(), category }); renderShopping(); showToast(t('itemUpdated'));
  }));
  $$('[data-remove-item]').forEach(button => button.addEventListener('click', async () => { if (await confirmAction(t('delete'), t('confirmDeleteItem'))) { removeItem(key, button.dataset.removeItem); renderShopping(); showToast(t('itemDeleted')); } }));
}

// Teaching resources
$('#resourceForm').addEventListener('submit', event => {
  event.preventDefault(); const title = $('#resourceTitle').value.trim(), url = $('#resourceUrl').value.trim();
  if (url && !/^https?:\/\//i.test(url)) { showToast(t('validUrl')); return; }
  if (getData().resources.some(resource => resource.title.toLocaleLowerCase() === title.toLocaleLowerCase())) { showToast(t('resourceExists')); return; }
  getData().resources.unshift({ id: crypto.randomUUID(), title, subject: $('#resourceSubject').value.trim(), className: $('#resourceClass').value.trim(), description: $('#resourceDescription').value.trim(), url, createdAt: new Date().toISOString() });
  saveData(); $('#resourceForm').reset(); renderResources(); showToast(t('resourceAdded'));
});
$('#resourceSearch').addEventListener('input', renderResources);
function renderResources() {
  const query = ($('#resourceSearch').value || '').toLocaleLowerCase(); const resources = getData().resources.filter(item => [item.title,item.subject,item.className,item.description].join(' ').toLocaleLowerCase().includes(query));
  $('#resourceList').innerHTML = resources.length ? resources.map(item => `<div class="resource-card"><span class="resource-icon">▣</span><div class="resource-card-main"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml([item.subject,item.className].filter(Boolean).join(' · '))}</small><p>${escapeHtml(item.description)}</p>${item.url ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('resourceLinkOpen'))} ↗</a>` : ''}</div><button class="icon-button" data-delete-resource="${item.id}" aria-label="${escapeHtml(t('delete'))}">×</button></div>`).join('') : emptyState(query ? 'emptySearch' : 'emptyResources', query ? '' : 'emptyResourcesSub');
  $$('[data-delete-resource]').forEach(button => button.addEventListener('click', async () => { if (await confirmAction(t('delete'), t('confirmDeleteResource'))) { getData().resources = getData().resources.filter(item => item.id !== button.dataset.deleteResource); saveData(); renderResources(); showToast(t('resourceDeleted')); } }));
}
function emptyState(title, subtitle) { return `<div class="empty-state"><span>✧</span><strong>${escapeHtml(t(title))}</strong>${subtitle ? `<p>${escapeHtml(t(subtitle))}</p>` : ''}</div>`; }

// Export/import and privacy
$('#exportBackup').addEventListener('click', () => { downloadFile(`maas-digital-desk-backup-${new Date().toISOString().slice(0,10)}.json`, JSON.stringify({ ...getData(), version:1, exportedAt:new Date().toISOString() }, null, 2), 'application/json'); showToast(t('backupExported')); });
$('#importBackup').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!validateBackup(parsed)) throw new Error('Invalid backup shape');
    if (await confirmAction(t('importTitle'), t('backupConfirm'), t('confirm'))) {
      replaceData({ version:1, language: parsed.language === 'bn' ? 'bn' : 'en', shopping: parsed.shopping, documents: parsed.documents, resources: parsed.resources, voiceDraft: typeof parsed.voiceDraft === 'string' ? parsed.voiceDraft : '' });
      language = getData().language; $('#voiceText').value = getData().voiceDraft; applyTranslations(); showToast(t('backupImported'));
    }
  } catch (error) { console.error(error); showToast(t('backupInvalid')); }
  event.target.value = '';
});
$('#clearAll').addEventListener('click', async () => {
  if (await confirmAction(t('clearAllTitle'), t('clearAllConfirm'))) {
    resetData(); language = 'en'; $('#voiceText').value = ''; $('#documentTitle').value = ''; $('#documentText').value = ''; $('#resourceSearch').value = ''; $('#shoppingMonth').value = monthKey(); editingDocumentId = null; applyTranslations(); showToast(t('allCleared'));
  }
});

// Restore hash navigation, then initialise all dynamic areas.
const initialView = window.location.hash.slice(1);
applyTranslations();
if (initialView && $('#view-' + initialView)) navigate(initialView);
