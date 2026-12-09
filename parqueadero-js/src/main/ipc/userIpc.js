const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');
const { isTrustedIpcSender, isAuthorizedSession } = require('./ipcGuard');

function registerUserIpc({ userService, authService }) {
  ipcMain.handle('users:list', async (event, { filtro } = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { ok: false, usuarios: [], mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'usuarios');
      if (!auth.ok) return { ok: false, usuarios: [], mensaje: auth.mensaje };
      const usuarios = userService.listarUsuarios(filtro);
      return { ok: true, usuarios };
    } catch (err) {
      logError('userIpc', 'users:list', err);
      return { ok: false, usuarios: [], mensaje: 'Error al listar usuarios.' };
    }
  });

  ipcMain.handle('users:register-public', async (event, datos = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      return userService.crearCuentaPublica(datos);
    } catch (err) {
      logError('userIpc', 'users:register-public', err);
      return { exito: false, mensaje: 'Ocurrió un error al guardar en la base de datos.' };
    }
  });

  ipcMain.handle('users:create-admin', async (event, datos = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'usuarios');
      if (!auth.ok) return { exito: false, mensaje: auth.mensaje };
      return userService.crearUsuarioAdmin(datos);
    } catch (err) {
      logError('userIpc', 'users:create-admin', err);
      return { exito: false, mensaje: 'Ocurrió un error al guardar el usuario.' };
    }
  });

  ipcMain.handle('users:update', async (event, datos = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'usuarios');
      if (!auth.ok) return { exito: false, mensaje: auth.mensaje };
      return userService.actualizarUsuario(datos);
    } catch (err) {
      logError('userIpc', 'users:update', err);
      return { exito: false, mensaje: 'Error al procesar la actualización.' };
    }
  });

  ipcMain.handle('users:remove', async (event, { usuario, adminPassword } = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'usuarios');
      if (!auth.ok) return { exito: false, mensaje: auth.mensaje };
      return userService.eliminarUsuario(usuario, adminPassword);
    } catch (err) {
      logError('userIpc', 'users:remove', err);
      return { exito: false, mensaje: 'Error al eliminar usuario.' };
    }
  });
}

module.exports = { registerUserIpc };
