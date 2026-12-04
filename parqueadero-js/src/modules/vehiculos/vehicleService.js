const { SERVICE_TYPES } = require('../../shared/constants');
const { normalizarPlaca, validarPlaca } = require('../../shared/validators/plateValidator');
const { calcularDiferenciaMinutos, formatearPermanencia } = require('../../shared/utils/dateUtils');

class VehicleService {
  constructor(recordRepo, clientRepo, tariffService, clientService) {
    this.recordRepo = recordRepo;
    this.clientRepo = clientRepo;
    this.tariffService = tariffService;
    this.clientService = clientService;
  }

  estaPlacaDentro(placa) {
    const placaNorm = normalizarPlaca(placa);
    if (!placaNorm) return false;
    return Boolean(this.recordRepo.findActiveByPlate(placaNorm));
  }

  registrarEntrada(placa, tipoVehiculo, tipoServicio, datosCliente = null) {
    const placaNorm = normalizarPlaca(placa);
    if (!placaNorm || !validarPlaca(placaNorm)) {
      return { exito: false, mensaje: 'Formato de placa inválido o vacío.' };
    }

    if (tipoServicio === SERVICE_TYPES.MEDIA_MENSUALIDAD || tipoServicio === SERVICE_TYPES.MENSUALIDAD) {
      const yaRegistrado = this.clientRepo.findByPlate(placaNorm);
      if (!yaRegistrado) {
        if (!datosCliente || !datosCliente.cedula || !datosCliente.telefono || !datosCliente.nombre) {
          return {
            exito: false,
            mensaje: 'Cédula, nombre y teléfono son obligatorios para mensualidad o media mensualidad.'
          };
        }
        const resCliente = this.clientService.registrarCliente({
          ...datosCliente,
          placa: placaNorm,
          servicio: tipoServicio
        });
        if (!resCliente.exito) return resCliente;
      }
    }

    if (this.recordRepo.findActiveByPlate(placaNorm)) {
      return { exito: false, mensaje: 'El vehículo ya se encuentra en el parqueadero.' };
    }

    let servicioAsignado = tipoServicio;
    let cedulaCliente = datosCliente ? datosCliente.cedula : null;
    if (!servicioAsignado || servicioAsignado === SERVICE_TYPES.FRACCION) {
      const clienteExistente = this.clientRepo.findByPlate(placaNorm);
      if (clienteExistente && (clienteExistente.estado === 'Activo' || !clienteExistente.estado)) {
        servicioAsignado = clienteExistente.servicio || clienteExistente.tipoSuscripcion || SERVICE_TYPES.MENSUALIDAD;
        cedulaCliente = clienteExistente.cedula;
      }
    }

    const nuevoRegistro = {
      id: Date.now().toString(),
      placa: placaNorm,
      tipoVehiculo: (tipoVehiculo || 'CARRO').toUpperCase(),
      tipoServicio: servicioAsignado || SERVICE_TYPES.FRACCION,
      entrada: new Date().toISOString(),
      salida: null,
      tiempoPermanencia: null,
      cobro: 0,
      estado: 'Ingresado',
      cedulaCliente
    };

    this.recordRepo.create(nuevoRegistro);
    return { exito: true, mensaje: 'Vehículo ingresado con éxito.', registro: nuevoRegistro };
  }

  previsualizarSalida(placa) {
    const placaNorm = normalizarPlaca(placa);
    if (!placaNorm) {
      return { exito: false, mensaje: 'Complete los campos requeridos para continuar.' };
    }

    const registroActivo = this.recordRepo.findActiveByPlate(placaNorm);
    if (!registroActivo) {
      return { exito: false, mensaje: `El vehículo ${placaNorm} no se encuentra o ya fue cobrado.` };
    }

    const ahora = new Date();
    const diffMinutos = Math.max(1, calcularDiferenciaMinutos(registroActivo.entrada, ahora));
    const tarifas = this.tariffService.obtenerTarifas();

    let cobroPreview = this.tariffService.calcularTarifa(
      registroActivo.tipoVehiculo,
      registroActivo.tipoServicio,
      diffMinutos,
      tarifas
    );

    let cliente = null;
    if (registroActivo.cedulaCliente) {
      cliente = this.clientRepo.findByCedula(registroActivo.cedulaCliente);
    } else {
      cliente = this.clientRepo.findByPlate(placaNorm);
    }

    if (
      (registroActivo.tipoServicio === SERVICE_TYPES.MENSUALIDAD ||
        registroActivo.tipoServicio === SERVICE_TYPES.MEDIA_MENSUALIDAD) &&
      cliente &&
      (cliente.estado === 'Activo' || !cliente.estado)
    ) {
      cobroPreview = 0;
    }

    return {
      exito: true,
      registro: registroActivo,
      cliente,
      ahora: ahora.toISOString(),
      diffMinutos,
      cobroPreview
    };
  }

  registrarSalida(placa, fechaSalidaCustom = null) {
    const placaNorm = normalizarPlaca(placa);
    const registro = this.recordRepo.findActiveByPlate(placaNorm);

    if (!registro) {
      return { exito: false, mensaje: 'Vehículo no encontrado o ya fue cobrado.' };
    }

    const salidaIso = fechaSalidaCustom ? new Date(fechaSalidaCustom).toISOString() : new Date().toISOString();
    const diffMinutos = calcularDiferenciaMinutos(registro.entrada, salidaIso);
    const tiempoPermanencia = formatearPermanencia(diffMinutos);

    let cobro = 0;
    let esMensualidadActiva = false;

    if (
      registro.tipoServicio === SERVICE_TYPES.MENSUALIDAD ||
      registro.tipoServicio === SERVICE_TYPES.MEDIA_MENSUALIDAD
    ) {
      const cliente = this.clientRepo.findByPlate(placaNorm) ||
        this.clientRepo.findByCedula(registro.cedulaCliente);
      if (cliente && (cliente.estado === 'Activo' || !cliente.estado)) {
        esMensualidadActiva = true;
        cobro = 0;
      }
    }

    if (!esMensualidadActiva) {
      const tarifas = this.tariffService.obtenerTarifas();
      cobro = this.tariffService.calcularTarifa(
        registro.tipoVehiculo,
        registro.tipoServicio,
        diffMinutos,
        tarifas
      );
    }

    const actualizado = {
      ...registro,
      salida: salidaIso,
      estado: 'Salida',
      tiempoPermanencia,
      cobro
    };

    this.recordRepo.updateById(registro.id, actualizado);
    const clienteData = actualizado.cedulaCliente
      ? this.clientRepo.findByCedula(actualizado.cedulaCliente)
      : null;

    return { exito: true, datosCobro: actualizado, cliente: clienteData };
  }
}

module.exports = { VehicleService };
