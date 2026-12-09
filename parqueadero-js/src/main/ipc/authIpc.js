const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');
const { isTrustedIpcSender } = require('./ipcGuard');

function registerAuthIpc({ authService, getMainWindow }) {
  ipcMain.handle('auth:login', async (event, { usuario, clave } = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { ok: false, mensaje: 'Origen no autorizado.' };
      return authService.validarCredenciales(usuario, clave);
    } catch (err) {
      logError('authIpc', 'auth:login', err);
      return { ok: false, mensaje: 'Error interno al validar credenciales.' };
    }
  });

  ipcMain.handle('auth:logout', async (event) => {
    try {
      if (!isTrustedIpcSender(event)) return { ok: false };
      return authService.cerrarSesion();
    } catch (err) {
      logError('authIpc', 'auth:logout', err);
      return { ok: false };
    }
  });

  ipcMain.handle('auth:login-lockout-status', async (event) => {
    try {
      if (!isTrustedIpcSender(event)) return { bloqueado: false, lockedUntil: null, restanteSegundos: 0, intentos: 0 };
      return authService.obtenerEstadoBloqueoLogin();
    } catch (err) {
      logError('authIpc', 'auth:login-lockout-status', err);
      return { bloqueado: false, lockedUntil: null, restanteSegundos: 0, intentos: 0 };
    }
  });

  ipcMain.handle('auth:verify-admin', async (event, { password } = {}) => {
    try {
      const ok = authService.verificarPasswordAdmin(password);
      return { ok };
    } catch (err) {
      logError('authIpc', 'auth:verify-admin', err);
      return { ok: false };
    }
  });

  ipcMain.handle('auth:renew-admin-password', async (event, { devPassword, newAdminPassword } = {}) => {
    try {
      return authService.renovarPasswordAdmin(devPassword, newAdminPassword);
    } catch (err) {
      logError('authIpc', 'auth:renew-admin-password', err);
      return { exito: false, mensaje: 'Error al renovar contraseña de administrador.' };
    }
  });

  ipcMain.handle('auth:unlock-programmer', async (event, { password } = {}) => {
    try {
      const valida = authService.verificarPasswordProgramador(password);
      if (valida) {
        const win = typeof getMainWindow === 'function' ? getMainWindow() : null;
        if (win) win.webContents.openDevTools();
        return { ok: true, mensaje: 'Acceso de programador concedido. Herramientas desbloqueadas.' };
      }
      return { ok: false, mensaje: 'Contraseña de programador incorrecta. Acceso denegado.' };
    } catch (err) {
      logError('authIpc', 'auth:unlock-programmer', err);
      return { ok: false, mensaje: 'Error al verificar contraseña de programador.' };
    }
  });
}

module.exports = { registerAuthIpc };
