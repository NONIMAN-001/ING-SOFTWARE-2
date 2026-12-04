const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');

function registerTariffIpc({ tariffService }) {
  ipcMain.handle('tariffs:get-all', async () => {
    try {
      const tarifas = tariffService.obtenerTarifas();
      return { ok: true, tarifas };
    } catch (err) {
      logError('tariffIpc', 'tariffs:get-all', err);
      return { ok: false, tarifas: { CARRO: {}, MOTO: {} }, mensaje: 'Error al cargar tarifas.' };
    }
  });

  ipcMain.handle('tariffs:update', async (event, { tarifas, passwordAdmin } = {}) => {
    try {
      return tariffService.actualizarTarifas(tarifas, passwordAdmin);
    } catch (err) {
      logError('tariffIpc', 'tariffs:update', err);
      return { exito: false, mensaje: 'Ocurrió un problema escribiendo en la base de datos.' };
    }
  });
}

module.exports = { registerTariffIpc };
