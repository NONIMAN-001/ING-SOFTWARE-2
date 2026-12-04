const { SERVICE_TYPES } = require('../../shared/constants');

class ReportService {
  constructor(recordRepo, clientRepo, closureRepo, tariffService, clientService, authService) {
    this.recordRepo = recordRepo;
    this.clientRepo = clientRepo;
    this.closureRepo = closureRepo;
    this.tariffService = tariffService;
    this.clientService = clientService;
    this.authService = authService;
  }

  obtenerIngresosDia() {
    const registros = this.recordRepo.findAll();
    return registros.reduce((acc, r) => (r.salida ? acc + (Number(r.cobro) || 0) : acc), 0);
  }

  obtenerHistorialRegistros(tipo = 'tipo1') {
    const todosRegistros = this.recordRepo.findAll();
    const clientes = this.clientRepo.findAll().map((c) => ({
      ...c,
      estadoCalculado: this.clientService.calcularEstadoCliente(c)
    }));

    const ingresosTotales = todosRegistros.reduce(
      (acc, r) => (r.salida ? acc + (Number(r.cobro) || 0) : acc),
      0
    );

    const filtrados = todosRegistros.filter((r) => {
      if (tipo === 'tipo2') {
        return r.tipoServicio === SERVICE_TYPES.MENSUALIDAD || r.tipoServicio === SERVICE_TYPES.MEDIA_MENSUALIDAD;
      }
      return r.tipoServicio === SERVICE_TYPES.FRACCION || r.tipoServicio === SERVICE_TYPES.DIA;
    });

    return { ok: true, registros: filtrados, clientes, ingresosTotales };
  }

  actualizarRegistro(id, datos, adminPassword) {
    if (!this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña incorrecta.' };
    }
    const ok = this.recordRepo.updateById(id, datos);
    return ok
      ? { exito: true, mensaje: 'Registro actualizado con éxito.' }
      : { exito: false, mensaje: 'No se encontró el registro a editar.' };
  }

  eliminarRegistro(id, adminPassword) {
    if (!this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña incorrecta.' };
    }
    const ok = this.recordRepo.deleteById(id);
    return ok
      ? { exito: true, mensaje: 'Registro eliminado con éxito.' }
      : { exito: false, mensaje: 'No se encontró el registro a eliminar.' };
  }

  vaciarRegistrosDia(adminPassword) {
    if (!this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña incorrecta. No tiene permisos para vaciar los registros.' };
    }

    const registros = this.recordRepo.findAll();
    const ahora = new Date();
    const fechaStr = ahora.toISOString().split('T')[0];
    const diaTexto = ahora.toLocaleDateString('es-CO', {
      weekday: 'long',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

    const totalVehiculos = registros.length;
    let gananciaTotal = 0;
    let vehiculosCobrados = 0;

    registros.forEach((r) => {
      gananciaTotal += Number(r.cobro) || 0;
      if (r.salida) vehiculosCobrados++;
    });

    const nuevoCierre = {
      id: Date.now().toString(),
      fecha: fechaStr,
      dia: diaTexto,
      timestamp: ahora.toISOString(),
      cantidadVehiculos: totalVehiculos,
      vehiculosCobrados,
      gananciaTotal,
      gananciasFinales: gananciaTotal
    };

    const { saved, clientesCount } = this.closureRepo.addClosureAndClearRecords(nuevoCierre, gananciaTotal);
    if (!saved) {
      return { exito: false, mensaje: 'Error al guardar el cierre del día.' };
    }

    return {
      exito: true,
      registrosEliminados: totalVehiculos,
      clientesConservados: clientesCount,
      cierre: nuevoCierre,
      gananciasFinales: gananciaTotal
    };
  }

  registrarGananciasInforme() {
    const registros = this.recordRepo.findAll();
    const clientes = this.clientRepo.findAll();
    const tarifas = this.tariffService.obtenerTarifas();
    const ahora = new Date();
    const mesClave = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`;
    const fechaStr = ahora.toISOString().split('T')[0];

    let gananciasPorRegistros = 0;
    let gananciasMensualidad = 0;

    registros.forEach((r) => {
      const monto = Number(r.cobro) || 0;
      const serv = (r.tipoServicio || '').toLowerCase();
      if (serv === SERVICE_TYPES.FRACCION || serv === SERVICE_TYPES.DIA) {
        gananciasPorRegistros += monto;
      } else if (serv.includes('mensualidad') || serv.includes('media')) {
        gananciasMensualidad += monto;
      }
    });

    const tarifasCarro = (tarifas && (tarifas.CARRO || tarifas.carro)) || {};
    clientes.forEach((c) => {
      const serv = (c.servicio || c.tipoSuscripcion || 'mensualidad').toLowerCase();
      const valorTarifa = serv.includes('media')
        ? (tarifasCarro.media_mensualidad || 70000)
        : (tarifasCarro.mensualidad || 120000);

      if (gananciasMensualidad === 0 || (c.estado === 'Activo' && (!c.estadoPago || c.estadoPago === 'Al día'))) {
        gananciasMensualidad += valorTarifa;
      }
    });

    const registroInforme = {
      id: Date.now().toString(),
      mes: mesClave,
      fecha: fechaStr,
      timestamp: ahora.toISOString(),
      gananciasMensualidad,
      gananciasPorRegistros,
      gananciasTotales: gananciasPorRegistros + gananciasMensualidad
    };

    this.closureRepo.saveMonthlyReport(registroInforme);
    return registroInforme;
  }

  obtenerCierresDelMes(mes = null, anio = null) {
    const cierres = this.closureRepo.findAllClosures();
    if ((mes === null || mes === 'todos') && anio === null) return cierres;

    return cierres.filter((c) => {
      const fecha = new Date(c.fecha || c.timestamp);
      if (isNaN(fecha.getTime())) return true;
      const matchMes = (mes !== null && mes !== 'todos') ? (fecha.getMonth() + 1) === Number(mes) : true;
      const matchAnio = anio !== null ? fecha.getFullYear() === Number(anio) : true;
      return matchMes && matchAnio;
    });
  }

  eliminarCierresHistorial(tipo, mes = null, anio = null, adminPassword) {
    if (!this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña incorrecta. No tiene permisos para eliminar el historial.' };
    }

    let eliminados = 0;
    if (tipo === 'todos') {
      eliminados = this.closureRepo.deleteClosures(() => false);
    } else {
      const m = Number(mes);
      const a = Number(anio);
      eliminados = this.closureRepo.deleteClosures((c) => {
        const fecha = new Date(c.fecha || c.timestamp);
        if (isNaN(fecha.getTime())) return false;
        const matchMes = (fecha.getMonth() + 1) === m;
        const matchAnio = fecha.getFullYear() === a;
        return !(matchMes && matchAnio);
      });
    }

    return { exito: true, eliminados };
  }
}

module.exports = { ReportService };
