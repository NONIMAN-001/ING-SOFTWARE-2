const { BrowserWindow, Menu, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { APP_TITLE } = require('../config/appConfig');

const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'none'"
].join('; ');

function configureSessionSecurity() {
  const ses = session.defaultSession;
  if (!ses) return;

  // Bloquear todos los permisos del SO salvo Bluetooth (impresora térmica local)
  ses.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    const isLocalFile = details && details.requestingUrl && details.requestingUrl.startsWith('file://');
    if (isLocalFile && permission === 'bluetooth') {
      return callback(true);
    }
    return callback(false);
  });

  ses.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    if (permission === 'bluetooth' && (!requestingOrigin || requestingOrigin === 'file://')) {
      return true;
    }
    return false;
  });

  // Inyectar CSP estricta en todas las respuestas
  ses.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...(details.responseHeaders || {}) };
    responseHeaders['Content-Security-Policy'] = [CSP_POLICY];
    callback({ responseHeaders });
  });
}

function createMainWindow({ onRequestDevUnlock } = {}) {
  configureSessionSecurity();

  const icoPath = path.join(__dirname, '../renderer/assets/sistem parking.ico');
  const pngPath = path.join(__dirname, '../renderer/assets/sistem parking.png');
  const icon = fs.existsSync(icoPath) ? icoPath : (fs.existsSync(pngPath) ? pngPath : undefined);

  const mainWindow = new BrowserWindow({
    width: 1040,
    height: 720,
    resizable: true,
    title: APP_TITLE,
    icon,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      devTools: true
    }
  });

  Menu.setApplicationMenu(null);

  const indexPath = path.join(__dirname, '../renderer/pages/index.html');
  mainWindow.loadFile(indexPath);

  // D-04: Garantizar recuperación del foco de teclado en WebContents al volver a la ventana
  mainWindow.on('focus', () => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.focus();
    }
  });

  // Restringir navegación únicamente a páginas locales dentro de src/renderer/pages
  const allowedPagesDir = path.resolve(__dirname, '../renderer/pages').toLowerCase();
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsed = new URL(navigationUrl);
      if (parsed.protocol !== 'file:') {
        event.preventDefault();
        return;
      }
      const targetPath = path.resolve(decodeURIComponent(parsed.pathname.replace(/^\/([a-zA-Z]:)/, '$1'))).toLowerCase();
      if (!targetPath.startsWith(allowedPagesDir)) {
        event.preventDefault();
      }
    } catch (e) {
      event.preventDefault();
    }
  });

  // Bloquear apertura de ventanas emergentes externas
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  // Interceptar atajos de DevTools
  mainWindow.webContents.on('before-input-event', (event, input) => {
    const isDevToolsShortcut =
      input.key === 'F12' ||
      (input.control && input.shift && ['I', 'i', 'J', 'j'].includes(input.key)) ||
      (input.control && ['u', 'U'].includes(input.key));

    if (isDevToolsShortcut) {
      event.preventDefault();
      if (typeof onRequestDevUnlock === 'function') {
        onRequestDevUnlock();
      }
    }
  });

  // Selección de impresora térmica Web Bluetooth
  mainWindow.webContents.on('select-bluetooth-device', (event, deviceList, callback) => {
    event.preventDefault();
    if (deviceList && deviceList.length > 0) {
      const printerDevice = deviceList.find((d) =>
        /pos|printer|thermal|mpt|xp|zj|58|80|bt/i.test(d.deviceName || '')
      ) || deviceList[0];
      callback(printerDevice.deviceId);
    } else {
      callback('');
    }
  });

  return mainWindow;
}

module.exports = { createMainWindow, CSP_POLICY };
