const { BrowserWindow, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { APP_TITLE } = require('../config/appConfig');

function createMainWindow({ onRequestDevUnlock } = {}) {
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
      sandbox: false,
      devTools: true
    }
  });

  Menu.setApplicationMenu(null);

  const indexPath = path.join(__dirname, '../renderer/pages/index.html');
  mainWindow.loadFile(indexPath);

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

module.exports = { createMainWindow };
