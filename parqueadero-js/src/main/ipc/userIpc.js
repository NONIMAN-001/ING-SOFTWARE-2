const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');

function registerUserIpc({ userService }) {
  ipcMain.handle('users:list', async (event, { filtro } = {}) => {
    try {
      const usuarios = userService.listarUsuarios(filtro);
      return { ok: true, usuarios };
    } catch (err) {
      logError('userIpc', 'users:list', err);
      return { ok: false, usuarios: [], mensaje: 'Error al listar usuarios.' };
    }
  });

  ipcMain.handle('users:register-public', async (event, datos = {}) => {
    try {
      return userService.crearCuentaPublica(datos);
    } catch (err) {
      logError('userIpc', 'users:register-public', err);
      return { exito: false, mensaje: 'Ocurrió un error al guardar en la base de datos.' };
    }
  });

  ipcMain.handle('users:create-admin', async (event, datos = {}) => {
    try {
      return userService.crearUsuarioAdmin(datos);
    } catch (err) {
      logError('userIpc', 'users:create-admin', err);
      return { exito: false, mensaje: 'Ocurrió un error al guardar el usuario.' };
    }
  });

  ipcMain.handle('users:update', async (event, datos = {}) => {
    try {
      return userService.actualizarUsuario(datos);
    } catch (err) {
      logError('userIpc', 'users:update', err);
      return { exito: false, mensaje: 'Error al procesar la actualización.' };
    }
  });

  ipcMain.handle('users:remove', async (event, { usuario, adminPassword } = {}) => {
    try {
      return userService.eliminarUsuario(usuario, adminPassword);
    } catch (err) {
      logError('userIpc', 'users:remove', err);
      return { exito: false, mensaje: 'Error al eliminar usuario.' };
    }
  });
}

module.exports = { registerUserIpc };
