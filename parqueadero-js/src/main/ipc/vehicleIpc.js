const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');
const { isTrustedIpcSender, isAuthorizedSession } = require('./ipcGuard');

function registerVehicleIpc({ vehicleService, clientService, tariffService, recordRepo, authService }) {
  ipcMain.handle('vehicles:register-entry', async (event, { placa, tipoVehiculo, tipoServicio, datosCliente } = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'registrar');
      if (!auth.ok) return { exito: false, mensaje: auth.mensaje };
      return vehicleService.registrarEntrada(placa, tipoVehiculo, tipoServicio, datosCliente);
    } catch (err) {
      logError('vehicleIpc', 'vehicles:register-entry', err);
      return { exito: false, mensaje: 'Error interno al registrar ingreso del vehículo.' };
    }
  });

  ipcMain.handle('vehicles:preview-exit', async (event, { placa } = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'cobrar');
      if (!auth.ok) return { exito: false, mensaje: auth.mensaje };
      return vehicleService.previsualizarSalida(placa);
    } catch (err) {
      logError('vehicleIpc', 'vehicles:preview-exit', err);
      return { exito: false, mensaje: 'Error interno al consultar vehículo.' };
    }
  });

  ipcMain.handle('vehicles:register-exit', async (event, { placa } = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'cobrar');
      if (!auth.ok) return { exito: false, mensaje: auth.mensaje };
      return vehicleService.registrarSalida(placa);
    } catch (err) {
      logError('vehicleIpc', 'vehicles:register-exit', err);
      return { exito: false, mensaje: 'Error interno al procesar el cobro.' };
    }
  });

  ipcMain.handle('clients:renew-subscription', async (event, payload = {}) => {
    try {
      if (!isTrustedIpcSender(event)) return { exito: false, mensaje: 'Origen no autorizado.' };
      const auth = isAuthorizedSession(authService, 'cobrar');
      if (!auth.ok) return { exito: false, mensaje: auth.mensaje };
      return clientService.renovarSuscripcion(payload, tariffService, recordRepo);
    } catch (err) {
      logError('vehicleIpc', 'clients:renew-subscription', err);
      return { exito: false, mensaje: 'Error interno al renovar la suscripción.' };
    }
  });
}

module.exports = { registerVehicleIpc };
