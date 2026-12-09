const { SERVICE_TYPES } = require('../../shared/constants');
const { normalizarPlaca, validarPlaca } = require('../../shared/validators/plateValidator');
const { validarTextoSeguro } = require('../../shared/validators/textValidator');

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

  // DF-05: Resumen estructurado para ticket de ganancias del día sin doble conteo
  obtenerResumenTicketGanancias() {
    const registros = this.recordRepo.findAll();
    const clientes = this.clientRepo.findAll();
    const tarifas = this.tariffService.obtenerTarifas();

    let normalCantidad = 0;
    let normalGanancias = 0;
    let diaCantidad = 0;
    let diaGanancias = 0;
    let mensualidadCantidad = 0;
    let mensualidadGanancias = 0;
    let mediaMensualidadCantidad = 0;
    let mediaMensualidadGanancias = 0;

    const placasMensualidadContadas = new Set();

    registros.forEach((r) => {
      if (!r) return;
      const serv = String(r.tipoServicio || '').toLowerCase();
      const estaCobrado = Boolean(r.salida) && r.estado === 'Salida' && Number(r.cobro) >= 0;

      if (serv === SERVICE_TYPES.FRACCION || serv === 'comun') {
        if (estaCobrado) {
          normalCantidad += 1;
          normalGanancias += Number(r.cobro) || 0;
        }
      } else if (serv === SERVICE_TYPES.DIA) {
        if (estaCobrado) {
          diaCantidad += 1;
          diaGanancias += Number(r.cobro) || 0;
        }
      } else if (serv === SERVICE_TYPES.MENSUALIDAD) {
        if (r.placa) placasMensualidadContadas.add(r.placa);
        mensualidadCantidad += 1;
        mensualidadGanancias += Number(r.cobro) || 0;
      } else if (serv === SERVICE_TYPES.MEDIA_MENSUALIDAD) {
        if (r.placa) placasMensualidadContadas.add(r.placa);
        mediaMensualidadCantidad += 1;
        mediaMensualidadGanancias += Number(r.cobro) || 0;
      }
    });

    // Incluir clientes frecuentes activos que no se hayan contabilizado ya en registros
    clientes.forEach((c) => {
      if (!c || (c.estado && c.estado !== 'Activo')) return;
      if (c.placa && placasMensualidadContadas.has(c.placa)) return;
      if (c.placa) placasMensualidadContadas.add(c.placa);

      const serv = String(c.servicio || c.tipoSuscripcion || 'mensualidad').toLowerCase();
      const tarifasCarro = (tarifas && (tarifas.CARRO || tarifas.carro)) || {};
      if (serv.includes('media')) {
        mediaMensualidadCantidad += 1;
        mediaMensualidadGanancias += Number(tarifasCarro.media_mensualidad) || 0;
      } else {
        mensualidadCantidad += 1;
        mensualidadGanancias += Number(tarifasCarro.mensualidad) || 0;
      }
    });

    const totalVehiculos =
      normalCantidad + diaCantidad + mensualidadCantidad + mediaMensualidadCantidad;
    const totalGanancias =
      normalGanancias + diaGanancias + mensualidadGanancias + mediaMensualidadGanancias;

    const ahora = new Date();
    return {
      parqueadero: {
        nombre: 'PARKING LA PRIMERA',
        subtitulo: 'Informe Diario de Ganancias',
        fecha: ahora.toLocaleDateString('es-CO'),
        hora: ahora.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true })
      },
      modalidades: {
        normal: { cantidad: normalCantidad, ganancias: normalGanancias },
        dia: { cantidad: diaCantidad, ganancias: diaGanancias },
        mensualidad: { cantidad: mensualidadCantidad, ganancias: mensualidadGanancias },
        mediaMensualidad: { cantidad: mediaMensualidadCantidad, ganancias: mediaMensualidadGanancias }
      },
      resumen: {
        totalVehiculos,
        totalGanancias
      }
    };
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
    const payload = { ...datos };
    if (payload.placa !== undefined) {
      const placaNorm = normalizarPlaca(payload.placa);
      if (!validarPlaca(placaNorm)) {
        return { exito: false, mensaje: 'La placa debe tener al menos 3 letras y 3 números en formato válido.' };
      }
      payload.placa = placaNorm;
    }
    if (payload.nombreCliente) {
      const seg = validarTextoSeguro(payload.nombreCliente, 'El nombre del cliente');
      if (!seg.ok) return { exito: false, mensaje: seg.mensaje };
    }
    const ok = this.recordRepo.updateById(id, payload);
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

  esRegistroLimpiable(r) {
    if (!r || typeof r !== 'object') return false;
    const serv = String(r.tipoServicio || '').toLowerCase();
    const esModalidadNormalODia =
      serv === SERVICE_TYPES.FRACCION || serv === SERVICE_TYPES.DIA || serv === 'comun';
    const estaFinalizado = Boolean(r.salida) && r.estado === 'Salida';
    const fueCobrado =
      r.cobro !== undefined && r.cobro !== null && r.cobro !== '' && Number.isFinite(Number(r.cobro));
    return esModalidadNormalODia && estaFinalizado && fueCobrado;
  }

  vaciarRegistrosDia(adminPassword) {
    if (!this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña incorrecta. No tiene permisos para vaciar los registros.' };
    }

    const registros = this.recordRepo.findAll();
    const registrosLimpiables = registros.filter((r) => this.esRegistroLimpiable(r));

    const ahora = new Date();
    const fechaStr = ahora.toISOString().split('T')[0];
    const diaTexto = ahora.toLocaleDateString('es-CO', {
      weekday: 'long',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

    const totalVehiculos = registrosLimpiables.length;
    let gananciaTotal = 0;

    registrosLimpiables.forEach((r) => {
      gananciaTotal += Number(r.cobro) || 0;
    });

    const nuevoCierre = {
      id: Date.now().toString(),
      fecha: fechaStr,
      dia: diaTexto,
      timestamp: ahora.toISOString(),
      cantidadVehiculos: totalVehiculos,
      vehiculosCobrados: totalVehiculos,
      gananciaTotal,
      gananciasFinales: gananciaTotal
    };

    const { saved, clientesCount, registrosRestantes } = this.closureRepo.addClosureAndClearRecords(
      nuevoCierre,
      gananciaTotal,
      (r) => this.esRegistroLimpiable(r)
    );
    if (!saved) {
      return { exito: false, mensaje: 'Error al guardar el cierre del día.' };
    }

    return {
      exito: true,
      registrosEliminados: totalVehiculos,
      registrosConservados: registrosRestantes,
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
