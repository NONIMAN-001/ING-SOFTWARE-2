const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');
const { isTrustedIpcSender, isAuthorizedSession } = require('./ipcGuard');

function registerTariffIpc({ tariffService, authService }) {
  ipcMain.handle('tariffs:get-all', async (event) => {
    try {
      if (!isTrustedIpcSender(event)) return { ok: false, tarifas: { CARRO: {}, MOTO: {} }, tiempoGraciaMinutos: 6 };
      const auth = isAuthorizedSession(authService);
      if (!auth.ok) return { ok: false, tarifas: { CARRO: {}, MOTO: {} }, tiempoGraciaMinutos: 6, mensaje: auth.mensaje };
      const tarifas = tariffService.obtenerTarifas();
      const tiempoGraciaMinutos = tariffService.obtenerTiempoGracia();
      return { ok: true, tarifas, tiempoGraciaMinutos };
    } catch (err) {
      logError('tariffIpc', 'tariffs:get-all', err);
      return {
        ok: false,
        tarifas: { CARRO: {}, MOTO: {} },
        tiempoGraciaMinutos: 6,
        mensaje: 'Error al cargar tarifas.'
      };
    }
  });

  ipcMain.handle('tariffs:update', async (event, { tarifas, tiempoGraciaMinutos, passwordAdmin } = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'tarifas');
      if (!auth.ok) return { exito: false, mensaje: auth.mensaje };
      return tariffService.actualizarTarifas(tarifas, passwordAdmin, tiempoGraciaMinutos);
    } catch (err) {
      logError('tariffIpc', 'tariffs:update', err);
      return { exito: false, mensaje: 'Ocurrió un problema escribiendo en la base de datos.' };
    }
  });
}

module.exports = { registerTariffIpc };
