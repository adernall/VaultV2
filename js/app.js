// ===== VAULT APP =====
let allFiles = [];
let allCollections = [];
let currentTab = 'home';
let currentViewingFile = null;
let menuTargetFile = null;
let selectedCollections = [];
let currentCollectionId = null;
let collectionBreadcrumb = [];
let currentSearchFilter = 'all';
let isFirstLaunch = false;
let passwordMode = 'enter'; // 'setup' | 'enter'
let metaTargetFile = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
  await initDB();
  await checkPasswordGate();
});

// ===== PASSWORD GATE =====
async function checkPasswordGate() {
  const pw = await getSetting('password');
  const setup = await getSetting('passwordSetup');
  const overlay = document.getElementById('passwordOverlay');

  if (!setup) {
    // First time - offer to create
    passwordMode = 'setup';
    overlay.querySelector('#passwordTitle').textContent = 'Welcome to Vault';
    overlay.querySelector('#passwordSubtitle').textContent = 'Create a password to protect your files';
    overlay.querySelector('#passwordSubmit').textContent = 'Set Password';
    overlay.querySelector('#skipPassword').style.display = 'block';
    overlay.classList.remove('hidden');
  } else if (pw) {
    // Has password - ask to unlock
    passwordMode = 'enter';
    overlay.querySelector('#passwordTitle').textContent = 'Vault is Locked';
    overlay.querySelector('#passwordSubtitle').textContent = 'Enter your password to continue';
    overlay.querySelector('#passwordSubmit').textContent = 'Unlock';
    overlay.querySelector('#skipPassword').style.display = 'none';
    overlay.classList.remove('hidden');
  } else {
    // No password set (was skipped)
    launchApp();
  }
}

async function handlePasswordSubmit() {
  const input = document.getElementById('passwordInput').value.trim();
  const errEl = document.getElementById('passwordError');
  errEl.classList.add('hidden');

  if (!input) { showPwError('Please enter a password.'); return; }

  if (passwordMode === 'setup') {
    if (input.length < 4) { showPwError('Password must be at least 4 characters.'); return; }
    await setSetting('password', btoa(input));
    await setSetting('passwordSetup', true);
    launchApp();
  } else {
    const stored = await getSetting('password');
    if (btoa(input) === stored) {
      launchApp();
    } else {
      showPwError('Incorrect password. Try again.');
      document.getElementById('passwordInput').value = '';
      document.getElementById('passwordInput').focus();
      document.getElementById('passwordCard').style.animation = 'none';
      document.getElementById('passwordCard').offsetHeight;
      document.getElementById('passwordCard').style.animation = 'shake 0.4s ease';
    }
  }
}
function showPwError(msg) {
  const el = document.getElementById('passwordError');
  el.textContent = msg; el.classList.remove('hidden');
}
async function skipPasswordSetup() {
  await setSetting('passwordSetup', true);
  launchApp();
}
function togglePasswordEye() {
  const input = document.getElementById('passwordInput');
  const icon = document.getElementById('eyeIcon');
  if (input.type === 'password') {
    input.type = 'text';
    icon.innerHTML = '<path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>';
  } else {
    input.type = 'password';
    icon.innerHTML = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const pwOverlay = document.getElementById('passwordOverlay');
    if (!pwOverlay.classList.contains('hidden')) handlePasswordSubmit();
  }
});

function launchApp() {
  document.getElementById('passwordOverlay').classList.add('hidden');
  const app = document.getElementById('app');
  app.classList.remove('hidden');
  app.style.animation = 'fadeIn 0.4s ease';
  loadApp();
}

async function loadApp() {
  allFiles = await getAllFiles();
  allCollections = await getAllCollections();
  renderHome();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  updateStorageInfo();
}

// ===== TAB SWITCHING =====
async function switchTab(tab) {
  if (currentTab === tab) return;
  document.getElementById(`page-${currentTab}`).classList.remove('active');
  document.getElementById(`page-${currentTab}`).classList.add('slide-out');
  setTimeout(() => {
    document.getElementById(`page-${currentTab}`).classList.remove('slide-out');
  }, 350);
  document.getElementById(`tab-${currentTab}`).classList.remove('active');

  currentTab = tab;
  document.getElementById(`page-${tab}`).classList.add('active');
  document.getElementById(`tab-${tab}`).classList.add('active');

  // Always re-sync from DB before rendering any tab
  allFiles = await getAllFiles();
  allCollections = await getAllCollections();

  if (tab === 'home') renderHome();
  if (tab === 'collections') renderCollections();
  if (tab === 'meta') resetMetaPage();
}

// ===== FILE TYPE HELPERS =====
function getFileType(file) {
  const mime = file.fileType || '';
  const name = (file.name || '').toLowerCase();
  if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico|tiff)$/i.test(name)) return 'image';
  if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (mime.includes('word') || mime.includes('document') || /\.(doc|docx|odt|rtf|txt)$/i.test(name)) return 'doc';
  if (mime.includes('spreadsheet') || mime.includes('excel') || /\.(xls|xlsx|csv|ods)$/i.test(name)) return 'doc';
  if (mime.includes('presentation') || /\.(ppt|pptx|odp)$/i.test(name)) return 'doc';
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|flac|aac|m4a)$/i.test(name)) return 'audio';
  if (mime.startsWith('video/') || /\.(mp4|mov|avi|mkv|webm|m4v)$/i.test(name)) return 'video';
  return 'other';
}
function getTypeIcon(type, name) {
  const icons = {
    image: '🖼️', pdf: '📄', doc: '📝', audio: '🎵', video: '🎬', other: '📎'
  };
  return icons[type] || '📎';
}
function getTypeColor(type) {
  return `type-${type}`;
}
function formatSize(bytes) {
  if (!bytes) return 'Unknown size';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}
function formatDate(ts) {
  if (!ts) return 'Unknown';
  const d = new Date(ts);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ===== FILE CARD =====
function createFileCard(file, delay = 0) {
  const type = getFileType(file);
  const card = document.createElement('div');
  card.className = 'file-card';
  card.style.animationDelay = `${delay}ms`;

  let thumbHTML = '';
  if (type === 'image' && file.dataUrl) {
    thumbHTML = `<div class="file-thumb"><img src="${file.dataUrl}" loading="lazy" /></div>`;
  } else {
    thumbHTML = `<div class="file-thumb"><div class="file-thumb-icon ${getTypeColor(type)}">${getTypeIcon(type, file.name)}</div></div>`;
  }

  card.innerHTML = `
    ${thumbHTML}
    <div class="file-name-row">
      <span class="file-name" title="${escHtml(file.name)}">${escHtml(file.name)}</span>
      <button class="three-dot-btn" onclick="openFileMenu('${file.id}',event)" title="Options">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/></svg>
      </button>
    </div>`;
  card.addEventListener('click', (e) => {
    if (e.target.closest('.three-dot-btn')) return;
    openFileViewer(file.id);
  });
  return card;
}
function escHtml(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ===== RENDER HOME =====
function renderHome() {
  const grid = document.getElementById('recentGrid');
  const allGrid = document.getElementById('allFilesGrid');
  const emptyHome = document.getElementById('emptyHome');
  const allLabel = document.getElementById('allFilesLabel');
  grid.innerHTML = ''; allGrid.innerHTML = '';

  if (!allFiles.length) {
    grid.appendChild(emptyHome);
    emptyHome.style.display = '';
    allLabel.style.display = 'none';
    return;
  }
  emptyHome.style.display = 'none';
  const sorted = [...allFiles].sort((a, b) => (b.lastAccessed || b.uploadedAt) - (a.lastAccessed || a.uploadedAt));
  const recent = sorted.slice(0, 6);
  const rest = sorted.slice(6);

  recent.forEach((f, i) => grid.appendChild(createFileCard(f, i * 40)));
  if (rest.length) {
    allLabel.style.display = 'block';
    rest.forEach((f, i) => allGrid.appendChild(createFileCard(f, i * 30)));
  } else { allLabel.style.display = 'none'; }
}

// ===== FILE UPLOAD =====
function triggerUpload() { document.getElementById('fileInput').click(); }
async function handleFileUpload(event) {
  const files = Array.from(event.target.files);
  if (!files.length) return;
  let count = 0;
  for (const file of files) {
    try {
      const fileObj = {
        id: 'f_' + Date.now() + '_' + Math.random().toString(36).slice(2),
        name: file.name,
        fileType: file.type,
        size: file.size,
        uploadedAt: Date.now(),
        lastAccessed: Date.now(),
        lastModifiedRaw: file.lastModified,
        collectionIds: []
      };
      // store file data
      const type = getFileType(fileObj);
      if (type === 'image') {
        fileObj.dataUrl = await readAsDataURL(file);
      } else {
        // store as base64 for other types too (for small files)
        if (file.size < 50 * 1024 * 1024) { // < 50MB
          fileObj.dataUrl = await readAsDataURL(file);
        }
      }
      await saveFile(fileObj);
      count++;
    } catch (e) { console.error('File upload error', e); }
  }
  event.target.value = '';
  // Re-sync from DB so the in-memory array is always the source of truth
  allFiles = await getAllFiles();
  allCollections = await getAllCollections();
  renderHome();
  showToast(`${count} file${count>1?'s':''} uploaded!`);
}
function readAsDataURL(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

// ===== FILE VIEWER =====
async function openFileViewer(fileId) {
  const file = allFiles.find(f => f.id === fileId);
  if (!file) return;
  // update last accessed
  file.lastAccessed = Date.now();
  await updateFile(file);
  currentViewingFile = fileId;
  document.getElementById('fileViewerName').textContent = file.name;
  const body = document.getElementById('fileViewerBody');
  body.innerHTML = '';
  const type = getFileType(file);

  if (type === 'image' && file.dataUrl) {
    const img = document.createElement('img');
    img.src = file.dataUrl; body.appendChild(img);
  } else if (type === 'audio' && file.dataUrl) {
    const audio = document.createElement('audio');
    audio.src = file.dataUrl; audio.controls = true; body.appendChild(audio);
  } else if (type === 'video' && file.dataUrl) {
    const video = document.createElement('video');
    video.src = file.dataUrl; video.controls = true; video.playsInline = true; body.appendChild(video);
  } else if (type === 'pdf' && file.dataUrl) {
    const iframe = document.createElement('iframe');
    iframe.src = file.dataUrl; body.appendChild(iframe);
  } else {
    const div = document.createElement('div');
    div.className = 'file-viewer-doc';
    div.innerHTML = `
      <div class="big-icon">${getTypeIcon(type, file.name)}</div>
      <div class="file-name">${escHtml(file.name)}</div>
      <div class="file-size">${formatSize(file.size)}</div>
      <p>Preview not available for this file type.</p>
      ${file.dataUrl ? `<button class="btn-primary" onclick="downloadFile('${file.id}')">Download File</button>` : ''}`;
    body.appendChild(div);
  }

  const modal = document.getElementById('fileViewerModal');
  modal.classList.remove('hidden');
  document.getElementById('bottomTab').style.display = 'none';
}
function closeFileViewer(event) {
  if (event && event.target !== document.getElementById('fileViewerModal')) return;
  document.getElementById('fileViewerModal').classList.add('hidden');
  document.getElementById('bottomTab').style.display = '';
  currentViewingFile = null;
  const body = document.getElementById('fileViewerBody');
  // Stop any media
  body.querySelectorAll('audio,video').forEach(m => m.pause());
}
function downloadFile(fileId) {
  const file = allFiles.find(f => f.id === fileId);
  if (!file || !file.dataUrl) return;
  const a = document.createElement('a');
  a.href = file.dataUrl; a.download = file.name; a.click();
}

// ===== THREE DOT MENU =====
function openFileMenu(fileId, event) {
  if (event) event.stopPropagation();
  menuTargetFile = fileId;
  const file = allFiles.find(f => f.id === fileId);
  if (!file) return;
  const info = document.getElementById('sheetFileInfo');
  info.innerHTML = `<div class="sheet-file-name">${escHtml(file.name)}</div><div class="sheet-file-meta">${formatSize(file.size)} · ${formatDate(file.uploadedAt)}</div>`;
  document.getElementById('fileMenu').classList.remove('hidden');
}
function closeFileMenu(event) {
  if (event && event.target !== document.getElementById('fileMenu')) return;
  document.getElementById('fileMenu').classList.add('hidden');
  menuTargetFile = null;
}
function openMetaForFile() {
  const fileId = menuTargetFile;
  closeFileMenu();
  closeFileViewer();
  switchTab('meta');
  setTimeout(() => extractMeta(fileId), 100);
}
async function deleteFileFromMenu() {
  const fileId = menuTargetFile;
  closeFileMenu();
  if (!fileId) return;
  if (!confirm('Delete this file? This cannot be undone.')) return;
  await deleteFile(fileId);
  // remove from collections in DB
  const freshColls = await getAllCollections();
  for (const coll of freshColls) {
    if (coll.fileIds && coll.fileIds.includes(fileId)) {
      coll.fileIds = coll.fileIds.filter(id => id !== fileId);
      await saveCollection(coll);
    }
  }
  // Re-sync in-memory arrays from DB
  allFiles = await getAllFiles();
  allCollections = await getAllCollections();
  renderHome();
  showToast('File deleted');
}
function addToCollectionFromMenu() {
  closeFileMenu();
  openAddToCollModal(menuTargetFile);
}
function shareFile() {
  const file = allFiles.find(f => f.id === menuTargetFile);
  closeFileMenu();
  if (!file) return;
  if (navigator.share && file.dataUrl) {
    fetch(file.dataUrl).then(r => r.blob()).then(blob => {
      const f = new File([blob], file.name, { type: file.fileType });
      navigator.share({ files: [f], title: file.name }).catch(() => {});
    });
  } else {
    showToast('Sharing not supported on this device');
  }
}
function showFileInfo() {
  const file = allFiles.find(f => f.id === menuTargetFile);
  closeFileMenu();
  if (!file) return;
  const type = getFileType(file);
  const colls = allCollections.filter(c => file.collectionIds && file.collectionIds.includes(c.id));
  const content = document.getElementById('fileInfoContent');
  content.innerHTML = `
    <div class="info-row"><span class="info-key">Name</span><span class="info-val">${escHtml(file.name)}</span></div>
    <div class="info-row"><span class="info-key">Type</span><span class="info-val">${file.fileType || type}</span></div>
    <div class="info-row"><span class="info-key">Size</span><span class="info-val">${formatSize(file.size)}</span></div>
    <div class="info-row"><span class="info-key">Uploaded</span><span class="info-val">${formatDate(file.uploadedAt)}</span></div>
    <div class="info-row"><span class="info-key">Last Accessed</span><span class="info-val">${formatDate(file.lastAccessed)}</span></div>
    ${file.lastModifiedRaw ? `<div class="info-row"><span class="info-key">File Modified</span><span class="info-val">${formatDate(file.lastModifiedRaw)}</span></div>` : ''}
    <div class="info-row"><span class="info-key">Collections</span><span class="info-val">${colls.length ? colls.map(c => c.icon + ' ' + c.name).join(', ') : 'None'}</span></div>`;
  document.getElementById('fileInfoModal').classList.remove('hidden');
}
function closeFileInfoModal(event) {
  if (event && event.target !== document.getElementById('fileInfoModal')) return;
  document.getElementById('fileInfoModal').classList.add('hidden');
}

// ===== SEARCH =====
function handleSearch() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  document.getElementById('clearSearch').classList.toggle('hidden', !q);
  renderSearchResults(q, currentSearchFilter);
}
function clearSearch() {
  document.getElementById('searchInput').value = '';
  document.getElementById('clearSearch').classList.add('hidden');
  renderSearchResults('', currentSearchFilter);
}
function filterSearch(filter, btn) {
  currentSearchFilter = filter;
  document.querySelectorAll('.filter-chips .chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  renderSearchResults(q, filter);
}
function renderSearchResults(q, filter) {
  const grid = document.getElementById('searchResults');
  grid.innerHTML = '';
  if (!q) {
    grid.innerHTML = `<div class="empty-state"><svg viewBox="0 0 64 64" fill="none"><circle cx="28" cy="28" r="18" stroke="var(--muted)" stroke-width="2"/><path d="M42 42L56 56" stroke="var(--muted)" stroke-width="2" stroke-linecap="round"/></svg><p>Start typing to search<br/>your uploaded files</p></div>`;
    return;
  }
  let results = allFiles.filter(f => f.name.toLowerCase().includes(q));
  if (filter !== 'all') results = results.filter(f => getFileType(f) === filter);
  if (!results.length) {
    grid.innerHTML = `<div class="empty-state"><svg viewBox="0 0 64 64" fill="none"><circle cx="28" cy="28" r="18" stroke="var(--muted)" stroke-width="2"/><path d="M42 42L56 56" stroke="var(--muted)" stroke-width="2" stroke-linecap="round"/></svg><p>No files match "<strong>${escHtml(q)}</strong>"</p></div>`;
    return;
  }
  results.forEach((f, i) => grid.appendChild(createFileCard(f, i * 30)));
}

// ===== COLLECTIONS =====
function renderCollections(parentId = null) {
  const grid = document.getElementById('collectionsGrid');
  const emptyEl = document.getElementById('emptyCollections');
  grid.innerHTML = '';
  const topLevel = allCollections.filter(c => (c.parentId || null) === parentId);
  if (!topLevel.length) { emptyEl.style.display = ''; grid.appendChild(emptyEl); return; }
  emptyEl.style.display = 'none';
  topLevel.forEach((coll, i) => {
    const card = document.createElement('div');
    card.className = 'collection-card';
    card.style.animationDelay = `${i * 50}ms`;
    const fileCount = (coll.fileIds || []).length;
    const subCount = allCollections.filter(c => c.parentId === coll.id).length;
    card.innerHTML = `<span class="coll-icon">${coll.icon || '📁'}</span><div class="coll-name">${escHtml(coll.name)}</div><div class="coll-count">${fileCount} file${fileCount!==1?'s':''} · ${subCount} sub</div>`;
    card.addEventListener('click', () => openCollectionView(coll.id));
    grid.appendChild(card);
  });
}

function showNewCollectionModal(parentId = null) {
  document.getElementById('newCollectionName').value = '';
  document.querySelectorAll('.coll-icon-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.coll-icon-btn').classList.add('active');
  document.getElementById('newCollectionModal').classList.remove('hidden');
  document.getElementById('newCollectionModal').dataset.parentId = parentId || '';
  setTimeout(() => document.getElementById('newCollectionName').focus(), 100);
}
function closeNewCollectionModal(event) {
  if (event && event.target !== document.getElementById('newCollectionModal')) return;
  document.getElementById('newCollectionModal').classList.add('hidden');
}
function selectCollIcon(btn) {
  document.querySelectorAll('.coll-icon-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}
async function createNewCollection() {
  const name = document.getElementById('newCollectionName').value.trim();
  if (!name) { showToast('Please enter a collection name'); return; }
  const icon = document.querySelector('.coll-icon-btn.active')?.dataset.icon || '📁';
  const parentId = document.getElementById('newCollectionModal').dataset.parentId || null;
  const coll = {
    id: 'c_' + Date.now() + '_' + Math.random().toString(36).slice(2),
    name, icon,
    parentId: parentId || null,
    fileIds: [],
    createdAt: Date.now()
  };
  await saveCollection(coll);
  // Re-sync from DB so rendering is always from source of truth
  allCollections = await getAllCollections();
  closeNewCollectionModal();
  if (parentId) { renderCollectionView(parentId); }
  else { renderCollections(); }
  showToast(`"${name}" created!`);
}

function openCollectionView(collId) {
  currentCollectionId = collId;
  const coll = allCollections.find(c => c.id === collId);
  if (!coll) return;
  document.getElementById('collViewTitle').textContent = coll.name;
  document.getElementById('collViewIcon').textContent = coll.icon || '📁';
  renderCollectionView(collId);
  document.getElementById('collectionView').classList.remove('hidden');
  document.getElementById('bottomTab').style.display = 'none';
}
function closeCollectionView() {
  document.getElementById('collectionView').classList.add('hidden');
  document.getElementById('bottomTab').style.display = '';
  currentCollectionId = null;
  renderCollections();
}
function renderCollectionView(collId) {
  const coll = allCollections.find(c => c.id === collId);
  if (!coll) return;
  // Sub-collections
  const subGrid = document.getElementById('subCollGrid');
  subGrid.innerHTML = '';
  const subs = allCollections.filter(c => c.parentId === collId);
  document.getElementById('subCollLabel').style.display = subs.length ? '' : 'none';
  subs.forEach((sub, i) => {
    const card = document.createElement('div');
    card.className = 'collection-card';
    card.style.animationDelay = `${i*50}ms`;
    const fc = (sub.fileIds||[]).length;
    card.innerHTML = `<span class="coll-icon">${sub.icon||'📁'}</span><div class="coll-name">${escHtml(sub.name)}</div><div class="coll-count">${fc} file${fc!==1?'s':''}</div>`;
    card.addEventListener('click', () => openCollectionView(sub.id));
    subGrid.appendChild(card);
  });
  // Files
  const filesGrid = document.getElementById('collFilesGrid');
  filesGrid.innerHTML = '';
  const fileIds = coll.fileIds || [];
  const files = fileIds.map(id => allFiles.find(f => f.id === id)).filter(Boolean);
  document.getElementById('collFilesLabel').style.display = files.length ? '' : 'none';
  files.forEach((f, i) => filesGrid.appendChild(createFileCard(f, i * 40)));
  const isEmpty = !subs.length && !files.length;
  document.getElementById('emptyCollView').style.display = isEmpty ? '' : 'none';
}
function showAddSubCollectionModal() {
  showNewCollectionModal(currentCollectionId);
}

// Add to collection
function openAddToCollModal(fileId) {
  menuTargetFile = fileId;
  const list = document.getElementById('collectionPickerList');
  list.innerHTML = '';
  selectedCollections = [];
  const file = allFiles.find(f => f.id === fileId);
  const topLevel = allCollections.filter(c => !c.parentId);
  if (!topLevel.length) {
    list.innerHTML = '<p style="color:var(--muted);font-size:13px;padding:8px 0">No collections yet. Create one first.</p>';
  } else {
    function renderCollTree(colls, depth = 0) {
      colls.forEach(coll => {
        const item = document.createElement('div');
        item.className = 'coll-picker-item';
        item.style.paddingLeft = `${12 + depth * 16}px`;
        if (file && file.collectionIds && file.collectionIds.includes(coll.id)) {
          item.classList.add('selected');
          selectedCollections.push(coll.id);
        }
        item.innerHTML = `<span class="coll-picker-icon">${coll.icon||'📁'}</span><span class="coll-picker-name">${escHtml(coll.name)}</span><div class="coll-picker-check"></div>`;
        item.addEventListener('click', () => {
          item.classList.toggle('selected');
          if (item.classList.contains('selected')) {
            if (!selectedCollections.includes(coll.id)) selectedCollections.push(coll.id);
          } else {
            selectedCollections = selectedCollections.filter(id => id !== coll.id);
          }
        });
        list.appendChild(item);
        const children = allCollections.filter(c => c.parentId === coll.id);
        if (children.length) renderCollTree(children, depth + 1);
      });
    }
    renderCollTree(topLevel);
  }
  document.getElementById('addToCollModal').classList.remove('hidden');
}
function closeAddToCollModal(event) {
  if (event && event.target !== document.getElementById('addToCollModal')) return;
  document.getElementById('addToCollModal').classList.add('hidden');
  selectedCollections = [];
}
async function confirmAddToCollection() {
  const fileId = menuTargetFile;
  // Always fetch fresh from DB to avoid stale in-memory state
  const freshFiles = await getAllFiles();
  const freshColls = await getAllCollections();
  const file = freshFiles.find(f => f.id === fileId);
  if (!file) { closeAddToCollModal(); return; }

  // Update file's collectionIds
  file.collectionIds = [...new Set(selectedCollections)];
  await updateFile(file);

  // Update each collection's fileIds
  for (const coll of freshColls) {
    const shouldHave = selectedCollections.includes(coll.id);
    const hasIt = (coll.fileIds || []).includes(fileId);
    if (shouldHave && !hasIt) {
      coll.fileIds = [...(coll.fileIds || []), fileId];
      await saveCollection(coll);
    } else if (!shouldHave && hasIt) {
      coll.fileIds = (coll.fileIds || []).filter(id => id !== fileId);
      await saveCollection(coll);
    }
  }

  // Re-sync in-memory arrays
  allFiles = await getAllFiles();
  allCollections = await getAllCollections();

  closeAddToCollModal();
  showToast('Collections updated!');

  // If a collection view is open, refresh it
  if (currentCollectionId) renderCollectionView(currentCollectionId);
}

// ===== META EXTRACT =====
function resetMetaPage() {
  document.getElementById('metaChooseArea').classList.remove('hidden');
  document.getElementById('metaResults').classList.add('hidden');
  document.getElementById('metaResults').innerHTML = '';
  metaTargetFile = null;
}
function openMetaPicker() {
  // show file picker from all files
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-card small-modal" onclick="event.stopPropagation()" style="max-height:80vh;overflow:hidden;display:flex;flex-direction:column">
      <h3>Choose a File</h3>
      <div style="overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:8px;margin-bottom:12px">
        ${allFiles.length ? allFiles.map(f => `
          <div class="coll-picker-item" onclick="pickMetaFile('${f.id}',this)" style="cursor:pointer">
            <span style="font-size:24px">${getTypeIcon(getFileType(f), f.name)}</span>
            <div><div style="font-size:14px;font-weight:500">${escHtml(f.name)}</div><div style="font-size:11px;color:var(--muted)">${formatSize(f.size)}</div></div>
          </div>`).join('') : '<p style="color:var(--muted);font-size:13px">No files uploaded yet.</p>'}
      </div>
      <button class="btn-ghost" onclick="this.closest('.modal-overlay').remove()">Cancel</button>
    </div>`;
  modal.addEventListener('click', (e) => { if(e.target===modal) modal.remove(); });
  document.body.appendChild(modal);
}
function pickMetaFile(fileId, el) {
  el.closest('.modal-overlay').remove();
  extractMeta(fileId);
}
async function extractMeta(fileId) {
  const file = allFiles.find(f => f.id === fileId);
  if (!file) return;
  metaTargetFile = fileId;
  document.getElementById('metaChooseArea').classList.add('hidden');
  const results = document.getElementById('metaResults');
  results.classList.remove('hidden');
  results.innerHTML = '';

  const type = getFileType(file);

  // --- Build metadata object ---
  const basicMeta = {
    'File Name': file.name,
    'File Size': formatSize(file.size),
    'File Type': file.fileType || 'Unknown',
    'Category': type.charAt(0).toUpperCase() + type.slice(1),
    'Uploaded to Vault': formatDate(file.uploadedAt),
    'Last Accessed': formatDate(file.lastAccessed),
    'Last Modified (original)': file.lastModifiedRaw ? formatDate(file.lastModifiedRaw) : 'Not available',
  };

  // --- Back button ---
  const backBtn = document.createElement('button');
  backBtn.className = 'meta-back-btn';
  backBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="15 18 9 12 15 6"/></svg> Back`;
  backBtn.onclick = resetMetaPage;
  results.appendChild(backBtn);

  // --- File header ---
  const header = document.createElement('div');
  header.className = 'meta-file-header';
  header.innerHTML = `<div class="meta-file-icon">${getTypeIcon(type, file.name)}</div><div><div class="meta-file-title">${escHtml(file.name)}</div><div class="meta-file-sub">${formatSize(file.size)} · ${file.fileType || type}</div></div>`;
  results.appendChild(header);

  // --- Basic section ---
  addMetaSection(results, 'Basic Information', basicMeta);

  // --- Image-specific ---
  if (type === 'image' && file.dataUrl) {
    const imgMeta = await extractImageMeta(file);
    addMetaSection(results, 'Image Details', imgMeta);
  }
  // --- Audio-specific ---
  if (type === 'audio' && file.dataUrl) {
    const aMeta = await extractAudioMeta(file);
    addMetaSection(results, 'Audio Details', aMeta);
  }
  // --- Video-specific ---
  if (type === 'video' && file.dataUrl) {
    const vMeta = await extractVideoMeta(file);
    addMetaSection(results, 'Video Details', vMeta);
  }

  // --- Vault history ---
  const histMeta = {
    'Times Accessed': file.accessCount ? file.accessCount : '1',
    'Vault ID': file.id,
    'Collections': (() => {
      const colls = allCollections.filter(c => (file.collectionIds||[]).includes(c.id));
      return colls.length ? colls.map(c => c.icon + ' ' + c.name).join(', ') : 'Not in any collection';
    })(),
  };
  addMetaSection(results, 'Vault History', histMeta);

  // update access count
  file.accessCount = (file.accessCount || 0) + 1;
  await updateFile(file);
}

function addMetaSection(container, title, dataObj) {
  const section = document.createElement('div');
  section.className = 'meta-section';
  let rowsHTML = '';
  for (const [k, v] of Object.entries(dataObj)) {
    rowsHTML += `<div class="meta-row"><span class="meta-key">${k}</span><span class="meta-val">${v || '—'}</span></div>`;
  }
  section.innerHTML = `<div class="meta-section-title">${title}</div>${rowsHTML}`;
  container.appendChild(section);
}

function extractImageMeta(file) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      resolve({
        'Width': img.naturalWidth + ' px',
        'Height': img.naturalHeight + ' px',
        'Aspect Ratio': gcd_ratio(img.naturalWidth, img.naturalHeight),
        'Color Mode': file.fileType?.includes('jpeg') ? 'RGB (JPEG)' : file.fileType?.includes('png') ? 'RGBA (PNG)' : 'Unknown',
        'Approximate Pixels': (img.naturalWidth * img.naturalHeight).toLocaleString(),
      });
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => resolve({ 'Details': 'Could not load image metadata' });
    img.src = file.dataUrl;
  });
}
function gcd_ratio(w, h) {
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  const g = gcd(w, h);
  return `${w/g} : ${h/g}`;
}

function extractAudioMeta(file) {
  return new Promise(resolve => {
    const audio = document.createElement('audio');
    audio.onloadedmetadata = () => {
      const dur = audio.duration;
      resolve({
        'Duration': isFinite(dur) ? `${Math.floor(dur/60)}m ${Math.floor(dur%60)}s` : 'Unknown',
        'Format': file.fileType || 'Unknown',
      });
      URL.revokeObjectURL(audio.src);
    };
    audio.onerror = () => resolve({ 'Duration': 'Could not read audio' });
    audio.src = file.dataUrl;
  });
}

function extractVideoMeta(file) {
  return new Promise(resolve => {
    const vid = document.createElement('video');
    vid.onloadedmetadata = () => {
      const dur = vid.duration;
      resolve({
        'Duration': isFinite(dur) ? `${Math.floor(dur/60)}m ${Math.floor(dur%60)}s` : 'Unknown',
        'Width': vid.videoWidth + ' px',
        'Height': vid.videoHeight + ' px',
        'Aspect Ratio': gcd_ratio(vid.videoWidth, vid.videoHeight),
        'Format': file.fileType || 'Unknown',
      });
      URL.revokeObjectURL(vid.src);
    };
    vid.onerror = () => resolve({ 'Duration': 'Could not read video' });
    vid.src = file.dataUrl;
  });
}

// ===== SETTINGS =====
function openSettings() {
  updateStorageInfo();
  document.getElementById('settingsOverlay').classList.remove('hidden');
}
function closeSettings() { document.getElementById('settingsOverlay').classList.add('hidden'); }
function openChangePassword() {
  document.getElementById('currentPwInput').value = '';
  document.getElementById('newPwInput').value = '';
  document.getElementById('confirmPwInput').value = '';
  document.getElementById('changePwError').classList.add('hidden');
  document.getElementById('changePasswordOverlay').classList.remove('hidden');
}
function closeChangePassword() { document.getElementById('changePasswordOverlay').classList.add('hidden'); }
async function submitChangePassword() {
  const curr = document.getElementById('currentPwInput').value;
  const newPw = document.getElementById('newPwInput').value;
  const conf = document.getElementById('confirmPwInput').value;
  const errEl = document.getElementById('changePwError');
  errEl.classList.add('hidden');
  const stored = await getSetting('password');
  if (stored && btoa(curr) !== stored) { showChangePwError('Current password is incorrect.'); return; }
  if (newPw.length < 4) { showChangePwError('New password must be at least 4 characters.'); return; }
  if (newPw !== conf) { showChangePwError('Passwords do not match.'); return; }
  await setSetting('password', btoa(newPw));
  closeChangePassword();
  showToast('Password updated!');
}
function showChangePwError(msg) {
  const el = document.getElementById('changePwError');
  el.textContent = msg; el.classList.remove('hidden');
}
async function removePassword() {
  if (!confirm('Remove your vault password? Anyone can access your files without a password.')) return;
  await deleteSetting('password');
  showToast('Password removed');
}
async function confirmClearAll() {
  if (!confirm('Delete ALL files and collections? This cannot be undone!')) return;
  await clearAllData();
  allFiles = []; allCollections = [];
  renderHome();
  renderCollections();
  showToast('All data cleared');
}
async function updateStorageInfo() {
  const est = await getStorageEstimate();
  const el = document.getElementById('storageUsed');
  if (est) {
    el.textContent = `${formatSize(est.usage)} used of ${formatSize(est.quota)}`;
  } else {
    const total = allFiles.reduce((sum, f) => sum + (f.size || 0), 0);
    el.textContent = `${allFiles.length} files · ~${formatSize(total)} used`;
  }
}

// ===== TOAST =====
function showToast(msg, duration = 2200) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.add('hidden'), duration);
}

// ===== ADD SHAKE ANIMATION =====
const style = document.createElement('style');
style.textContent = `@keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-8px)} 40%{transform:translateX(8px)} 60%{transform:translateX(-6px)} 80%{transform:translateX(6px)} }`;
document.head.appendChild(style);
