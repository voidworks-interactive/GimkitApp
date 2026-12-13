const webview = document.getElementById('gimkitView');
const homeControl = document.getElementById('homeControl');
const homeBtn = document.getElementById('homeBtn');
const homeMenu = document.getElementById('homeMenu');
const joinGameBtn = document.getElementById('joinGameBtn');
const hostGameBtn = document.getElementById('hostGameBtn');
const quickJoinOpenBtn = document.getElementById('quickJoinOpenBtn');
const bookmarkCurrentBtn = document.getElementById('bookmarkCurrentBtn');
const bookmarksList = document.getElementById('bookmarksList');
const backBtn = document.getElementById('backBtn');
const reloadBtn = document.getElementById('reloadBtn');
const muteBtn = document.getElementById('muteBtn');
const zoomOutBtn = document.getElementById('zoomOutBtn');
const zoomResetBtn = document.getElementById('zoomResetBtn');
const zoomInBtn = document.getElementById('zoomInBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const shortcutsBtn = document.getElementById('shortcutsBtn');
const clearSessionBtn = document.getElementById('clearSessionBtn');
const quitAppBtn = document.getElementById('quitAppBtn');
const loadingBar = document.getElementById('loadingBar');

const tutorialCard = document.getElementById('tutorialCard');
const tutorialBadge = document.getElementById('tutorialBadge');
const tutorialTitle = document.getElementById('tutorialTitle');
const tutorialBody = document.getElementById('tutorialBody');
const tutorialSkipBtn = document.getElementById('tutorialSkipBtn');
const tutorialPrimaryBtn = document.getElementById('tutorialPrimaryBtn');

const quickJoinModal = document.getElementById('quickJoinModal');
const quickJoinCloseBtn = document.getElementById('quickJoinCloseBtn');
const quickJoinForm = document.getElementById('quickJoinForm');
const gameCodeInput = document.getElementById('gameCodeInput');
const recentCodesWrap = document.getElementById('recentCodesWrap');
const recentCodesList = document.getElementById('recentCodesList');

const shortcutsModal = document.getElementById('shortcutsModal');
const shortcutsCloseBtn = document.getElementById('shortcutsCloseBtn');

const offlineOverlay = document.getElementById('offlineOverlay');
const offlineMessage = document.getElementById('offlineMessage');
const retryLoadBtn = document.getElementById('retryLoadBtn');

const TUTORIAL_STORAGE_KEY = 'kitdeck_tutorial_completed_v1';
const api = window.kitdeckAPI;

const URLS = (api && api.urls) || {
  join: 'https://www.gimkit.com/join',
  host: 'https://www.gimkit.com'
};

let tutorialStep = 0;
let appSettings = {
  muted: false,
  zoomFactor: 1.0,
  bookmarks: [],
  recentCodes: []
};

function setMenuOpen(isOpen) {
  homeMenu.hidden = !isOpen;
  homeBtn.setAttribute('aria-expanded', String(isOpen));
}

function navigateTo(url) {
  setMenuOpen(false);
  offlineOverlay.hidden = true;
  if (typeof webview.loadURL === 'function') {
    webview.loadURL(url);
  } else {
    webview.src = url;
  }
}

function joinWithCode(rawCode) {
  const clean = String(rawCode || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10);
  if (!clean) return;
  quickJoinModal.hidden = true;
  gameCodeInput.value = '';
  if (api) {
    api.addRecentCode(clean).then((codes) => {
      appSettings.recentCodes = codes;
      renderRecentCodes();
    });
  }
  navigateTo(`${URLS.join}?gc=${encodeURIComponent(clean)}`);
}

function renderSettingsUI() {
  muteBtn.textContent = appSettings.muted ? 'Unmute' : 'Mute';
  muteBtn.classList.toggle('active', Boolean(appSettings.muted));
  zoomResetBtn.textContent = `${Math.round((appSettings.zoomFactor || 1.0) * 100)}%`;
  renderBookmarks();
  renderRecentCodes();
}

function renderBookmarks() {
  bookmarksList.innerHTML = '';
  const items = appSettings.bookmarks || [];
  if (items.length === 0) {
    const p = document.createElement('p');
    p.className = 'empty-hint';
    p.textContent = 'No saved pages yet';
    bookmarksList.appendChild(p);
    return;
  }

  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'bookmark-row';

    const openBtn = document.createElement('button');
    openBtn.className = 'bookmark-open-btn';
    openBtn.type = 'button';
    openBtn.textContent = item.title;
    openBtn.title = item.url;
    openBtn.addEventListener('click', () => navigateTo(item.url));

    const delBtn = document.createElement('button');
    delBtn.className = 'bookmark-del-btn';
    delBtn.type = 'button';
    delBtn.textContent = '\u00d7';
    delBtn.title = 'Remove bookmark';
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!api) return;
      appSettings.bookmarks = await api.removeBookmark(item.url);
      renderBookmarks();
    });

    row.appendChild(openBtn);
    row.appendChild(delBtn);
    bookmarksList.appendChild(row);
  });
}

function renderRecentCodes() {
  recentCodesList.innerHTML = '';
  const codes = appSettings.recentCodes || [];
  recentCodesWrap.hidden = codes.length === 0;
  codes.forEach((code) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'recent-chip';
    chip.textContent = code;
    chip.addEventListener('click', () => joinWithCode(code));
    recentCodesList.appendChild(chip);
  });
}

function openQuickJoin() {
  setMenuOpen(false);
  renderRecentCodes();
  quickJoinModal.hidden = false;
  setTimeout(() => gameCodeInput.focus(), 20);
}

function openShortcuts() {
  setMenuOpen(false);
  shortcutsModal.hidden = false;
}

async function applyZoom(nextZoom) {
  const clamped = Math.min(2.0, Math.max(0.5, Number(nextZoom.toFixed(2))));
  appSettings.zoomFactor = clamped;
  if (typeof webview.setZoomFactor === 'function') {
    webview.setZoomFactor(clamped);
  }
  if (api) {
    appSettings = await api.updateSettings({ zoomFactor: clamped });
  }
  renderSettingsUI();
}

function clearTutorialHighlights() {
  homeBtn.classList.remove('highlight-ring');
  hostGameBtn.classList.remove('highlight-item');
  joinGameBtn.classList.remove('highlight-item');
}

function finishTutorial() {
  localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
  tutorialCard.hidden = true;
  clearTutorialHighlights();
  setMenuOpen(false);
}

function renderTutorialStep(step) {
  tutorialStep = step;
  clearTutorialHighlights();
  tutorialCard.hidden = false;

  if (step === 0) {
    tutorialBadge.textContent = 'Quick Tutorial';
    tutorialTitle.textContent = 'Welcome to KitDeck';
    tutorialBody.textContent =
      'Learn how to switch between joining and hosting, enter room codes quickly, and save bookmarks.';
    tutorialSkipBtn.hidden = false;
    tutorialSkipBtn.textContent = 'Skip';
    tutorialPrimaryBtn.textContent = 'Yes!';
  } else if (step === 1) {
    setMenuOpen(true);
    homeBtn.classList.add('highlight-ring');
    hostGameBtn.classList.add('highlight-item');
    tutorialBadge.textContent = 'Step 1 of 2';
    tutorialTitle.textContent = 'How to Host & Bookmark';
    tutorialBody.textContent =
      'Use the KitDeck menu to switch to Host Game, save favorite kits as bookmarks, or mute audio.';
    tutorialSkipBtn.hidden = false;
    tutorialSkipBtn.textContent = 'Skip';
    tutorialPrimaryBtn.textContent = 'Next';
  } else if (step === 2) {
    setMenuOpen(true);
    homeBtn.classList.add('highlight-ring');
    joinGameBtn.classList.add('highlight-item');
    tutorialBadge.textContent = 'Step 2 of 2';
    tutorialTitle.textContent = 'Quick Join Anytime';
    tutorialBody.textContent =
      'Press Ctrl+K anytime to enter a game code directly or pick from your recent rooms.';
    tutorialSkipBtn.hidden = true;
    tutorialPrimaryBtn.textContent = 'Got it!';
  }
}

homeBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  setMenuOpen(homeMenu.hidden);
});

joinGameBtn.addEventListener('click', () => navigateTo(URLS.join));
hostGameBtn.addEventListener('click', () => navigateTo(URLS.host));
quickJoinOpenBtn.addEventListener('click', openQuickJoin);

bookmarkCurrentBtn.addEventListener('click', async () => {
  if (!api || typeof webview.getURL !== 'function') return;
  const url = webview.getURL();
  const title = typeof webview.getTitle === 'function' ? webview.getTitle() : url;
  const res = await api.addBookmark({ title, url });
  if (res && res.ok) {
    appSettings.bookmarks = res.bookmarks;
    renderBookmarks();
  }
});

backBtn.addEventListener('click', () => {
  if (typeof webview.canGoBack === 'function' && webview.canGoBack()) {
    webview.goBack();
  }
});

reloadBtn.addEventListener('click', () => {
  offlineOverlay.hidden = true;
  if (typeof webview.reload === 'function') {
    webview.reload();
  }
});

muteBtn.addEventListener('click', async () => {
  const nextMuted = !appSettings.muted;
  if (typeof webview.setAudioMuted === 'function') {
    webview.setAudioMuted(nextMuted);
  }
  if (api) {
    appSettings = await api.updateSettings({ muted: nextMuted });
  } else {
    appSettings.muted = nextMuted;
  }
  renderSettingsUI();
});

zoomOutBtn.addEventListener('click', () => applyZoom((appSettings.zoomFactor || 1.0) - 0.1));
zoomResetBtn.addEventListener('click', () => applyZoom(1.0));
zoomInBtn.addEventListener('click', () => applyZoom((appSettings.zoomFactor || 1.0) + 0.1));

fullscreenBtn.addEventListener('click', () => {
  setMenuOpen(false);
  if (api) api.toggleFullscreen();
});

shortcutsBtn.addEventListener('click', openShortcuts);

clearSessionBtn.addEventListener('click', async () => {
  if (!api) return;
  await api.clearSession();
  setMenuOpen(false);
  navigateTo(URLS.join);
});

quitAppBtn.addEventListener('click', () => {
  if (!api) return;
  api.quitApp();
});

quickJoinForm.addEventListener('submit', (e) => {
  e.preventDefault();
  joinWithCode(gameCodeInput.value);
});

quickJoinCloseBtn.addEventListener('click', () => {
  quickJoinModal.hidden = true;
});

shortcutsCloseBtn.addEventListener('click', () => {
  shortcutsModal.hidden = true;
});

retryLoadBtn.addEventListener('click', () => {
  offlineOverlay.hidden = true;
  if (typeof webview.reload === 'function') {
    webview.reload();
  }
});

tutorialSkipBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  finishTutorial();
});

tutorialPrimaryBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  if (tutorialStep === 0) {
    renderTutorialStep(1);
  } else if (tutorialStep === 1) {
    renderTutorialStep(2);
  } else {
    finishTutorial();
  }
});

document.addEventListener('click', (event) => {
  if (!homeControl.contains(event.target)) {
    setMenuOpen(false);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setMenuOpen(false);
    quickJoinModal.hidden = true;
    shortcutsModal.hidden = true;
  }
});

window.addEventListener('blur', () => {
  if (tutorialCard.hidden) {
    setMenuOpen(false);
  }
});

webview.addEventListener('did-start-loading', () => {
  loadingBar.classList.add('active');
});

webview.addEventListener('did-stop-loading', () => {
  loadingBar.classList.remove('active');
});

webview.addEventListener('did-fail-load', (event) => {
  if (event.isMainFrame && event.errorCode !== -3) {
    loadingBar.classList.remove('active');
    offlineMessage.textContent = `Could not reach Gimkit (${event.errorDescription || 'Network error'}).`;
    offlineOverlay.hidden = false;
  }
});

if (api) {
  api.getSettings().then((settings) => {
    appSettings = settings;
    renderSettingsUI();
  });

  api.onAction(({ action, payload }) => {
    if (action === 'navigate' && payload) {
      navigateTo(payload);
    } else if (action === 'join-code' && payload) {
      joinWithCode(payload);
    } else if (action === 'open-quick-join') {
      openQuickJoin();
    } else if (action === 'open-shortcuts') {
      openShortcuts();
    } else if (action === 'reload') {
      offlineOverlay.hidden = true;
      webview.reload();
    } else if (action === 'go-back' && webview.canGoBack()) {
      webview.goBack();
    } else if (action === 'go-forward' && webview.canGoForward()) {
      webview.goForward();
    } else if (action === 'zoom-in') {
      applyZoom((appSettings.zoomFactor || 1.0) + 0.1);
    } else if (action === 'zoom-out') {
      applyZoom((appSettings.zoomFactor || 1.0) - 0.1);
    } else if (action === 'zoom-reset') {
      applyZoom(1.0);
    } else if (action === 'settings-updated' && payload) {
      appSettings = payload;
      renderSettingsUI();
    }
  });
}

if (!localStorage.getItem(TUTORIAL_STORAGE_KEY)) {
  renderTutorialStep(0);
}
