const { MAX_PERSONAL_FIELD_LENGTH, SERVICE_TYPES } = require('../../shared/constants');
const { normalizarPlaca, validarPlaca } = require('../../shared/validators/plateValidator');
const { validarTextoSeguro } = require('../../shared/validators/textValidator');

class ClientService {
  constructor(clientRepo) {
    this.clientRepo = clientRepo;
  }

  obtenerClientes() {
    return this.clientRepo.findAll();
  }

  registrarCliente(datos) {
    const { nombre, cedula, telefono, placa, servicio, estado, fechaInicio, fechaVencimiento } = datos || {};

    if (!nombre || !cedula || !telefono) {
      return { exito: false, mensaje: 'Campos obligatorios incompletos.' };
    }

    const nombreTrim = String(nombre).trim();
    const cedulaTrim = String(cedula).trim();
    const telefonoTrim = String(telefono).trim();

    const seguroNombre = validarTextoSeguro(nombreTrim, 'El nombre del cliente');
    if (!seguroNombre.ok) {
      return { exito: false, mensaje: seguroNombre.mensaje };
    }

    if (
      nombreTrim.length > MAX_PERSONAL_FIELD_LENGTH ||
      cedulaTrim.length > MAX_PERSONAL_FIELD_LENGTH ||
      telefonoTrim.length > MAX_PERSONAL_FIELD_LENGTH
    ) {
      return {
        exito: false,
        mensaje: `Los datos personales no pueden superar los ${MAX_PERSONAL_FIELD_LENGTH} caracteres.`
      };
    }

    if (!/^\d+$/.test(telefonoTrim)) {
      return { exito: false, mensaje: 'El teléfono debe contener únicamente números.' };
    }

    const existe = this.clientRepo.findByCedula(cedula);
    if (existe) {
      return { exito: false, mensaje: 'Ya existe un cliente registrado con esta cédula.' };
    }

    const servicioFinal = servicio || SERVICE_TYPES.MENSUALIDAD;
    const diasVigencia = servicioFinal === SERVICE_TYPES.MEDIA_MENSUALIDAD ? 15 : 30;
    const inicioIso = fechaInicio || new Date().toISOString();
    const vencimientoIso =
      fechaVencimiento ||
      new Date(new Date(inicioIso).getTime() + diasVigencia * 24 * 60 * 60 * 1000).toISOString();

    const nuevoCliente = {
      id: Date.now().toString(),
      nombre: String(nombre).trim(),
      cedula: String(cedula).trim(),
      telefono: String(telefono).trim(),
      placa: placa ? normalizarPlaca(placa) : null,
      servicio: servicioFinal,
      estado: estado || 'Activo',
      estadoPago: 'Al día',
      mesesPendientes: 0,
      fechaInicio: inicioIso,
      fechaVencimiento: vencimientoIso
    };

    this.clientRepo.create(nuevoCliente);
    return { exito: true, cliente: nuevoCliente };
  }

  // D-02: Renovación anticipada o vencida de mensualidad / media mensualidad
  renovarSuscripcion({ placa, tipoVehiculo = 'CARRO', tipoServicio, datosCliente = null }, tariffService, recordRepo) {
    const placaNorm = normalizarPlaca(placa);
    if (!placaNorm || !validarPlaca(placaNorm)) {
      return { exito: false, mensaje: 'Formato de placa inválido o vacío.' };
    }

    const servicioRenovacion =
      tipoServicio === SERVICE_TYPES.MEDIA_MENSUALIDAD
        ? SERVICE_TYPES.MEDIA_MENSUALIDAD
        : SERVICE_TYPES.MENSUALIDAD;
    const vehiculoNorm = String(tipoVehiculo || 'CARRO').toUpperCase();

    let cliente = this.clientRepo.findByPlate(placaNorm);
    if (!cliente && datosCliente && datosCliente.cedula) {
      cliente = this.clientRepo.findByCedula(datosCliente.cedula);
    }

    if (!cliente) {
      if (!datosCliente || !datosCliente.nombre || !datosCliente.cedula || !datosCliente.telefono) {
        return {
          exito: false,
          mensaje: 'No existe un cliente frecuente para esta placa. Complete los datos personales para registrarlo.'
        };
      }
      const resReg = this.registrarCliente({
        ...datosCliente,
        placa: placaNorm,
        servicio: servicioRenovacion
      });
      if (!resReg.exito) return resReg;
      cliente = resReg.cliente;
    }

    const tarifas = tariffService.obtenerTarifas();
    const preciosVehiculo = (tarifas && tarifas[vehiculoNorm]) || {};
    const montoCobro = Number(preciosVehiculo[servicioRenovacion]) || 0;
    if (montoCobro <= 0) {
      return { exito: false, mensaje: `No hay tarifa configurada para ${vehiculoNorm} (${servicioRenovacion}).` };
    }

    const dias = servicioRenovacion === SERVICE_TYPES.MEDIA_MENSUALIDAD ? 15 : 30;
    const ahora = new Date();
    const vencActual = cliente.fechaVencimiento ? new Date(cliente.fechaVencimiento) : null;
    const baseFecha =
      vencActual && !Number.isNaN(vencActual.getTime()) && vencActual.getTime() > ahora.getTime()
        ? vencActual
        : ahora;

    const nuevaFechaVencimiento = new Date(
      baseFecha.getTime() + dias * 24 * 60 * 60 * 1000
    ).toISOString();

    const actualizado = {
      ...cliente,
      placa: placaNorm,
      servicio: servicioRenovacion,
      estado: 'Activo',
      estadoPago: 'Al día',
      mesesPendientes: 0,
      fechaVencimiento: nuevaFechaVencimiento
    };

    this.clientRepo.updateById(cliente.id, actualizado);

    const ahoraIso = ahora.toISOString();
    const registroRenovacion = {
      id: Date.now().toString(),
      placa: placaNorm,
      tipoVehiculo: vehiculoNorm,
      tipoServicio: servicioRenovacion,
      entrada: ahoraIso,
      salida: ahoraIso,
      tiempoPermanencia: `${dias} días`,
      cobro: montoCobro,
      estado: 'Salida',
      cedulaCliente: actualizado.cedula,
      renovacion: true
    };
    if (recordRepo) {
      recordRepo.create(registroRenovacion);
    }

    return {
      exito: true,
      cobro: montoCobro,
      diasAgregados: dias,
      fechaVencimiento: nuevaFechaVencimiento,
      cliente: actualizado,
      registro: registroRenovacion
    };
  }

  calcularEstadoCliente(cliente, fechaReferencia = new Date()) {
    if (!cliente) return { estado: 'Desconocido', alDia: false, mesesPendientes: 0, texto: 'N/A' };

    let fVenc;
    if (cliente.fechaVencimiento) {
      fVenc = new Date(cliente.fechaVencimiento);
    } else if (cliente.fechaInicio) {
      fVenc = new Date(new Date(cliente.fechaInicio).getTime() + 30 * 24 * 60 * 60 * 1000);
    } else {
      fVenc = new Date();
    }

    const ahora = new Date(fechaReferencia);
    const diffMs = fVenc.getTime() - ahora.getTime();

    if (diffMs >= 0) {
      const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      return {
        estado: 'Al día',
        alDia: true,
        mesesPendientes: 0,
        diasRestantes,
        diasVencido: 0,
        fechaVencimiento: fVenc.toISOString(),
        texto: diasRestantes > 0 ? `Al día (${diasRestantes}d restantes)` : 'Al día (vence hoy)'
      };
    }

    const diasVencido = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60 * 24));
    const mesesPendientes = Math.max(1, Math.floor(diasVencido / 30) + 1);
    return {
      estado: 'Pendiente',
      alDia: false,
      mesesPendientes,
      diasRestantes: 0,
      diasVencido,
      fechaVencimiento: fVenc.toISOString(),
      texto: `Pendiente (${mesesPendientes} ${mesesPendientes === 1 ? 'mes' : 'meses'})`
    };
  }

  actualizarSuscripcionesVencidas(fechaReferencia = new Date()) {
    const clientes = this.clientRepo.findAll();
    let modificados = 0;

    const actualizados = clientes.map((cliente) => {
      const info = this.calcularEstadoCliente(cliente, fechaReferencia);
      const copy = { ...cliente };
      if (!info.alDia && copy.estadoPago !== 'Pendiente') {
        copy.estadoPago = 'Pendiente';
        copy.mesesPendientes = info.mesesPendientes;
        copy.estado = 'Vencido';
        modificados++;
      } else if (info.alDia && copy.estadoPago !== 'Al día') {
        copy.estadoPago = 'Al día';
        copy.mesesPendientes = 0;
        copy.estado = 'Activo';
        modificados++;
      }
      return copy;
    });

    if (modificados > 0) {
      this.clientRepo.saveAll(actualizados);
    }

    return { modificados, clientes: actualizados };
  }
}

module.exports = { ClientService };
