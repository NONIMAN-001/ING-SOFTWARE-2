const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');
const { isTrustedIpcSender, isAuthorizedSession } = require('./ipcGuard');

function registerSystemIpc({ getMainWindow, authService }) {
  ipcMain.handle('system:get-printers', async (event) => {
    try {
      if (!isTrustedIpcSender(event) || !isAuthorizedSession(authService).ok) return [];
      const win = typeof getMainWindow === 'function' ? getMainWindow() : null;
      if (!win) return [];
      return await win.webContents.getPrintersAsync();
    } catch (err) {
      logError('systemIpc', 'system:get-printers', err);
      return [];
    }
  });

  ipcMain.handle('system:print-to-device', async (event, { deviceName, silent = true } = {}) => {
    try {
      if (!isTrustedIpcSender(event) || !isAuthorizedSession(authService).ok) {
        return { success: false, errorType: 'Sesión o origen no autorizado' };
      }
      const win = typeof getMainWindow === 'function' ? getMainWindow() : null;
      if (!win) return { success: false, error: 'No window' };
      return await new Promise((resolve) => {
        win.webContents.print(
          { silent, printBackground: true, deviceName },
          (success, errorType) => resolve({ success, errorType })
        );
      });
    } catch (err) {
      logError('systemIpc', 'system:print-to-device', err);
      return { success: false, errorType: err.message };
    }
  });
}

module.exports = { registerSystemIpc };
