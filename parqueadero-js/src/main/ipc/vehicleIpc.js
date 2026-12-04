const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');

function registerVehicleIpc({ vehicleService }) {
  ipcMain.handle('vehicles:register-entry', async (event, { placa, tipoVehiculo, tipoServicio, datosCliente } = {}) => {
    try {
      return vehicleService.registrarEntrada(placa, tipoVehiculo, tipoServicio, datosCliente);
    } catch (err) {
      logError('vehicleIpc', 'vehicles:register-entry', err);
      return { exito: false, mensaje: 'Error interno al registrar ingreso del vehículo.' };
    }
  });

  ipcMain.handle('vehicles:preview-exit', async (event, { placa } = {}) => {
    try {
      return vehicleService.previsualizarSalida(placa);
    } catch (err) {
      logError('vehicleIpc', 'vehicles:preview-exit', err);
      return { exito: false, mensaje: 'Error interno al consultar vehículo.' };
    }
  });

  ipcMain.handle('vehicles:register-exit', async (event, { placa } = {}) => {
    try {
      return vehicleService.registrarSalida(placa);
    } catch (err) {
      logError('vehicleIpc', 'vehicles:register-exit', err);
      return { exito: false, mensaje: 'Error interno al procesar el cobro.' };
    }
  });
}

module.exports = { registerVehicleIpc };
