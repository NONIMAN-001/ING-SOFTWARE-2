const { ipcMain } = require('electron');
const { logError } = require('../../shared/errors/AppError');

function registerReportIpc({ reportService }) {
  ipcMain.handle('reports:daily-income', async () => {
    try {
      return { ok: true, total: reportService.obtenerIngresosDia() };
    } catch (err) {
      logError('reportIpc', 'reports:daily-income', err);
      return { ok: false, total: 0 };
    }
  });

  ipcMain.handle('reports:daily-summary', async () => {
    try {
      return { ok: true, resumen: reportService.obtenerResumenDia() };
    } catch (err) {
      logError('reportIpc', 'reports:daily-summary', err);
      return { ok: false, mensaje: 'Error al generar el resumen de ganancias del día.' };
    }
  });

  ipcMain.handle('reports:get-history', async (event, { tipo } = {}) => {
    try {
      return reportService.obtenerHistorialRegistros(tipo);
    } catch (err) {
      logError('reportIpc', 'reports:get-history', err);
      return {
        ok: false,
        error: err.message || 'Error al consultar el historial.',
        registros: [],
        clientes: [],
        ingresosTotales: 0
      };
    }
  });

  ipcMain.handle('reports:update-record', async (event, { id, datos, adminPassword } = {}) => {
    try {
      return reportService.actualizarRegistro(id, datos, adminPassword);
    } catch (err) {
      logError('reportIpc', 'reports:update-record', err);
      return { exito: false, mensaje: 'Error al actualizar el registro.' };
    }
  });

  ipcMain.handle('reports:delete-record', async (event, { id, adminPassword } = {}) => {
    try {
      return reportService.eliminarRegistro(id, adminPassword);
    } catch (err) {
      logError('reportIpc', 'reports:delete-record', err);
      return { exito: false, mensaje: 'Error al eliminar el registro.' };
    }
  });

  ipcMain.handle('reports:clear-daily', async (event, { password } = {}) => {
    try {
      return reportService.vaciarRegistrosDia(password);
    } catch (err) {
      logError('reportIpc', 'reports:clear-daily', err);
      return { exito: false, mensaje: 'Error al vaciar los registros del día.' };
    }
  });

  ipcMain.handle('reports:register-informe', async () => {
    try {
      const informe = reportService.registrarGananciasInforme();
      return { ok: true, informe };
    } catch (err) {
      logError('reportIpc', 'reports:register-informe', err);
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('reports:get-monthly', async (event, { mes, anio } = {}) => {
    try {
      const cierres = reportService.obtenerCierresDelMes(mes, anio);
      return { ok: true, cierres };
    } catch (err) {
      logError('reportIpc', 'reports:get-monthly', err);
      return { ok: false, error: err.message, cierres: [] };
    }
  });

  ipcMain.handle('reports:delete-monthly', async (event, { tipo, mes, anio, password } = {}) => {
    try {
      return reportService.eliminarCierresHistorial(tipo, mes, anio, password);
    } catch (err) {
      logError('reportIpc', 'reports:delete-monthly', err);
      return { exito: false, mensaje: 'Error al eliminar historial mensual.' };
    }
  });
}

module.exports = { registerReportIpc };
