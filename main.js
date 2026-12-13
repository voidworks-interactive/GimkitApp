const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  screen,
  session,
  shell,
  ipcMain
} = require('electron');
const fs = require('fs');
const path = require('path');

const GIMKIT_JOIN_URL = 'https://www.gimkit.com/join';
const GIMKIT_HOST_URL = 'https://www.gimkit.com';
const APP_NAME = 'KitDeck';

// Enable automatic Wayland/X11 selection on Linux
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
}

app.setName(APP_NAME);

let mainWindow = null;
let tray = null;
let webviewWebContents = null;
let isQuitting = false;

const DEFAULT_SETTINGS = {
  windowBounds: { width: 1280, height: 820, isMaximized: false },
  muted: false,
  zoomFactor: 1.0,
  minimizeToTray: false,
  bookmarks: [],
  recentCodes: []
};

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'kitdeck-settings.json');
}

function loadSettings() {
  try {
    const raw = fs.readFileSync(getSettingsPath(), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      windowBounds: {
        ...DEFAULT_SETTINGS.windowBounds,
        ...(parsed.windowBounds || {})
      },
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      recentCodes: Array.isArray(parsed.recentCodes) ? parsed.recentCodes : []
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  try {
    fs.mkdirSync(path.dirname(getSettingsPath()), { recursive: true });
    fs.writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save settings:', err);
  }
}

let currentSettings = loadSettings();

function getCleanUserAgent(win) {
  const defaultUA = win.webContents.getUserAgent();
  return defaultUA
    .replace(/\sElectron\/[^\s]+/g, '')
    .replace(/\skitdeck\/[^\s]+/gi, '')
    .replace(/\sgimkit\/[^\s]+/gi, '')
    .replace(/\sgimkit-launcher\/[^\s]+/gi, '');
}

function isAllowedPopupUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const allowedHosts = [
      'gimkit.com',
      'accounts.google.com',
      'clever.com',
      'appleid.apple.com',
      'login.microsoftonline.com'
    ];
    return allowedHosts.some(
      (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

function isSafeGimkitUrl(url) {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'gimkit.com' || parsed.hostname.endsWith('.gimkit.com'))
    );
  } catch {
    return false;
  }
}

function getValidatedWindowBounds(saved) {
  const width = Math.max(900, Number(saved?.width) || 1280);
  const height = Math.max(600, Number(saved?.height) || 820);
  const x = typeof saved?.x === 'number' ? saved.x : undefined;
  const y = typeof saved?.y === 'number' ? saved.y : undefined;

  if (x !== undefined && y !== undefined) {
    const displays = screen.getAllDisplays();
    const visible = displays.some((d) => {
      const b = d.workArea;
      return x >= b.x - 100 && x < b.x + b.width && y >= b.y - 40 && y < b.y + b.height;
    });
    if (visible) {
      return { width, height, x, y };
    }
  }
  return { width, height };
}

function sendActionToRenderer(action, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('kitdeck:action', { action, payload });
  }
}

function updateTrayMenu() {
  if (!tray) return;
  const contextMenu = Menu.buildFromTemplate([
    {
      label: mainWindow && mainWindow.isVisible() ? 'Hide KitDeck' : 'Show KitDeck',
      click: () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
          mainWindow.focus();
        }
        updateTrayMenu();
      }
    },
    { type: 'separator' },
    {
      label: 'Join Game',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
        sendActionToRenderer('navigate', GIMKIT_JOIN_URL);
      }
    },
    {
      label: 'Host Game',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
        sendActionToRenderer('navigate', GIMKIT_HOST_URL);
      }
    },
    {
      label: currentSettings.muted ? 'Unmute Audio' : 'Mute Audio',
      type: 'checkbox',
      checked: currentSettings.muted,
      click: () => {
        currentSettings.muted = !currentSettings.muted;
        saveSettings(currentSettings);
        if (webviewWebContents && !webviewWebContents.isDestroyed()) {
          webviewWebContents.setAudioMuted(currentSettings.muted);
        }
        sendActionToRenderer('settings-updated', currentSettings);
        updateTrayMenu();
      }
    },
    { type: 'separator' },
    {
      label: 'Quit KitDeck',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(contextMenu);
}

function createTray() {
  try {
    const iconPath = path.join(__dirname, 'build', 'icon.png');
    const icon = nativeImage.createFromPath(iconPath).resize({ width: 22, height: 22 });
    tray = new Tray(icon);
    tray.setToolTip(APP_NAME);
    tray.on('click', () => {
      if (!mainWindow) return;
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
      updateTrayMenu();
    });
    updateTrayMenu();
  } catch (err) {
    console.warn('System tray unavailable in this desktop session:', err.message);
  }
}

function buildAppMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Quick Join by Code',
          accelerator: 'CmdOrCtrl+K',
          click: () => sendActionToRenderer('open-quick-join')
        },
        {
          label: 'Join Game',
          accelerator: 'CmdOrCtrl+1',
          click: () => sendActionToRenderer('navigate', GIMKIT_JOIN_URL)
        },
        {
          label: 'Host Game',
          accelerator: 'CmdOrCtrl+2',
          click: () => sendActionToRenderer('navigate', GIMKIT_HOST_URL)
        },
        { type: 'separator' },
        {
          label: 'Quit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            isQuitting = true;
            app.quit();
          }
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Reload Page',
          accelerator: 'CmdOrCtrl+R',
          click: () => sendActionToRenderer('reload')
        },
        {
          label: 'Back',
          accelerator: 'Alt+Left',
          click: () => sendActionToRenderer('go-back')
        },
        {
          label: 'Forward',
          accelerator: 'Alt+Right',
          click: () => sendActionToRenderer('go-forward')
        },
        { type: 'separator' },
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+=',
          click: () => sendActionToRenderer('zoom-in')
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click: () => sendActionToRenderer('zoom-out')
        },
        {
          label: 'Reset Zoom',
          accelerator: 'CmdOrCtrl+0',
          click: () => sendActionToRenderer('zoom-reset')
        },
        { type: 'separator' },
        {
          label: 'Toggle Fullscreen',
          accelerator: 'F11',
          click: () => {
            if (mainWindow) {
              mainWindow.setFullScreen(!mainWindow.isFullScreen());
            }
          }
        }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Keyboard Shortcuts',
          accelerator: 'CmdOrCtrl+/',
          click: () => sendActionToRenderer('open-shortcuts')
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createMainWindow() {
  const iconPath = path.join(
    __dirname,
    'build',
    process.platform === 'win32' ? 'icon.ico' : 'icon.png'
  );
  const bounds = getValidatedWindowBounds(currentSettings.windowBounds);

  mainWindow = new BrowserWindow({
    ...bounds,
    minWidth: 900,
    minHeight: 600,
    title: APP_NAME,
    icon: iconPath,
    autoHideMenuBar: true,
    backgroundColor: '#111827',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false
    }
  });

  if (currentSettings.windowBounds?.isMaximized) {
    mainWindow.maximize();
  }

  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(path.join(__dirname, 'build', 'icon.png'));
  }

  const cleanUA = getCleanUserAgent(mainWindow);
  session.fromPartition('persist:gimkit').setUserAgent(cleanUA);

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
  });

  const persistBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const isMaximized = mainWindow.isMaximized();
    const normalBounds = isMaximized
      ? currentSettings.windowBounds
      : mainWindow.getNormalBounds();
    currentSettings.windowBounds = {
      width: normalBounds.width,
      height: normalBounds.height,
      x: normalBounds.x,
      y: normalBounds.y,
      isMaximized
    };
    saveSettings(currentSettings);
  };

  mainWindow.on('resized', persistBounds);
  mainWindow.on('moved', persistBounds);
  mainWindow.on('maximize', persistBounds);
  mainWindow.on('unmaximize', persistBounds);

  mainWindow.on('close', (event) => {
    persistBounds();
    if (!isQuitting && currentSettings.minimizeToTray && tray) {
      event.preventDefault();
      mainWindow.hide();
      updateTrayMenu();
    }
  });

  mainWindow.webContents.on('did-attach-webview', (_event, contents) => {
    webviewWebContents = contents;
    contents.setUserAgent(cleanUA);
    contents.setAudioMuted(Boolean(currentSettings.muted));
    contents.setZoomFactor(Number(currentSettings.zoomFactor) || 1.0);

    contents.setWindowOpenHandler(({ url }) => {
      if (isAllowedPopupUrl(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 540,
            height: 680,
            autoHideMenuBar: true,
            parent: mainWindow,
            webPreferences: {
              partition: 'persist:gimkit',
              contextIsolation: true,
              nodeIntegration: false
            }
          }
        };
      }
      shell.openExternal(url);
      return { action: 'deny' };
    });
  });

  return mainWindow;
}

function registerIpcHandlers() {
  ipcMain.handle('kitdeck:get-settings', () => currentSettings);

  ipcMain.handle('kitdeck:update-settings', (_event, partial) => {
    if (typeof partial !== 'object' || partial === null) return currentSettings;

    if (typeof partial.muted === 'boolean') {
      currentSettings.muted = partial.muted;
      if (webviewWebContents && !webviewWebContents.isDestroyed()) {
        webviewWebContents.setAudioMuted(partial.muted);
      }
      updateTrayMenu();
    }

    if (typeof partial.zoomFactor === 'number') {
      const clamped = Math.min(2.0, Math.max(0.5, Number(partial.zoomFactor.toFixed(2))));
      currentSettings.zoomFactor = clamped;
      if (webviewWebContents && !webviewWebContents.isDestroyed()) {
        webviewWebContents.setZoomFactor(clamped);
      }
    }

    if (typeof partial.minimizeToTray === 'boolean') {
      currentSettings.minimizeToTray = partial.minimizeToTray;
    }

    saveSettings(currentSettings);
    return currentSettings;
  });

  ipcMain.handle('kitdeck:add-recent-code', (_event, code) => {
    const clean = String(code || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10);
    if (!clean) return currentSettings.recentCodes;
    currentSettings.recentCodes = [
      clean,
      ...currentSettings.recentCodes.filter((c) => c !== clean)
    ].slice(0, 6);
    saveSettings(currentSettings);
    return currentSettings.recentCodes;
  });

  ipcMain.handle('kitdeck:add-bookmark', (_event, item) => {
    if (!item || typeof item.url !== 'string' || !isSafeGimkitUrl(item.url)) {
      return { ok: false, error: 'Only https://*.gimkit.com URLs can be bookmarked.' };
    }
    const title = String(item.title || item.url).trim().slice(0, 60) || 'Saved Kit';
    const existing = currentSettings.bookmarks.filter((b) => b.url !== item.url);
    currentSettings.bookmarks = [{ title, url: item.url }, ...existing].slice(0, 15);
    saveSettings(currentSettings);
    return { ok: true, bookmarks: currentSettings.bookmarks };
  });

  ipcMain.handle('kitdeck:remove-bookmark', (_event, url) => {
    currentSettings.bookmarks = currentSettings.bookmarks.filter((b) => b.url !== url);
    saveSettings(currentSettings);
    return currentSettings.bookmarks;
  });

  ipcMain.handle('kitdeck:toggle-fullscreen', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    return next;
  });

  ipcMain.handle('kitdeck:clear-session', async () => {
    const part = session.fromPartition('persist:gimkit');
    await part.clearStorageData();
    await part.clearCache();
    return true;
  });

ipcMain.handle('kitdeck:quit-app', () => {
  isQuitting = true;
  app.quit();
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
      const joinArg = argv.find((arg) => arg.startsWith('--join='));
      if (joinArg) {
        const code = joinArg.slice('--join='.length).replace(/[^a-zA-Z0-9]/g, '');
        if (code) {
          sendActionToRenderer('join-code', code);
        }
      }
    }
  });

  app.whenReady().then(() => {
    registerIpcHandlers();
    buildAppMenu();
    createMainWindow();
    createTray();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      } else if (mainWindow) {
        mainWindow.show();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

module.exports = {
  GIMKIT_JOIN_URL,
  GIMKIT_HOST_URL,
  isAllowedPopupUrl,
  isSafeGimkitUrl
};
