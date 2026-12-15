const { SERVICE_TYPES } = require('../../shared/constants');
const {
  normalizarPlaca,
  validarPlaca,
  mensajePlacaInvalida
} = require('../../shared/validators/plateValidator');
const {
  validarNombrePersona,
  validarTelefono,
  validarCedula
} = require('../../shared/validators/textValidator');
const { calcularDiferenciaMinutos, formatearPermanencia } = require('../../shared/utils/dateUtils');

const SERVICIOS_VALIDOS = Object.values(SERVICE_TYPES);

function esSuscripcion(servicio) {
  return servicio === SERVICE_TYPES.MENSUALIDAD || servicio === SERVICE_TYPES.MEDIA_MENSUALIDAD;
}

// Si se escribieron datos personales opcionales (fracción / día), también deben ser válidos.
function validarDatosOpcionales(datosCliente) {
  if (!datosCliente) return null;
  const { nombre, cedula, telefono } = datosCliente;
  if (nombre && String(nombre).trim()) {
    const v = validarNombrePersona(nombre, 'nombre del cliente');
    if (!v.ok) return v.mensaje;
  }
  if (cedula && String(cedula).trim()) {
    const v = validarCedula(cedula);
    if (!v.ok) return v.mensaje;
  }
  if (telefono && String(telefono).trim()) {
    const v = validarTelefono(telefono);
    if (!v.ok) return v.mensaje;
  }
  return null;
}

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
    const tipoVeh = String(tipoVehiculo || 'CARRO').toUpperCase();
    if (tipoVeh !== 'CARRO' && tipoVeh !== 'MOTO') {
      return { exito: false, mensaje: 'Tipo de vehículo inválido.' };
    }
    if (tipoServicio && !SERVICIOS_VALIDOS.includes(tipoServicio)) {
      return { exito: false, mensaje: 'Tipo de servicio inválido.' };
    }

    const placaNorm = normalizarPlaca(placa);
    if (!placaNorm) {
      return { exito: false, mensaje: 'Formato de placa inválido o vacío.' };
    }
    if (!validarPlaca(placaNorm, tipoVeh)) {
      return { exito: false, mensaje: mensajePlacaInvalida(tipoVeh) };
    }

    // Primero se rechaza el duplicado para no dejar clientes creados a medias.
    if (this.recordRepo.findActiveByPlate(placaNorm)) {
      return { exito: false, mensaje: 'El vehículo ya se encuentra en el parqueadero.' };
    }

    const errorDatos = validarDatosOpcionales(datosCliente);
    if (errorDatos) {
      return { exito: false, mensaje: errorDatos };
    }

    let servicioAsignado = tipoServicio || SERVICE_TYPES.FRACCION;
    let cedulaCliente = null;
    let pagoSuscripcion = 0;

    if (esSuscripcion(servicioAsignado)) {
      const yaRegistrado = this.clientRepo.findByPlate(placaNorm);
      if (yaRegistrado) {
        cedulaCliente = yaRegistrado.cedula;
      } else {
        if (!datosCliente || !datosCliente.cedula || !datosCliente.telefono || !datosCliente.nombre) {
          return {
            exito: false,
            mensaje: 'Cédula, nombre y teléfono son obligatorios para mensualidad o media mensualidad.'
          };
        }
        const resCliente = this.clientService.registrarCliente({
          ...datosCliente,
          placa: placaNorm,
          servicio: servicioAsignado
        });
        if (!resCliente.exito) return resCliente;
        cedulaCliente = resCliente.cliente.cedula;
        // El valor de la suscripción nueva se recauda al registrarla.
        pagoSuscripcion = this.tariffService.calcularTarifa(tipoVeh, servicioAsignado, 0);
      }
    } else if (servicioAsignado === SERVICE_TYPES.FRACCION) {
      const clienteExistente = this.clientRepo.findByPlate(placaNorm);
      if (clienteExistente && (clienteExistente.estado === 'Activo' || !clienteExistente.estado)) {
        servicioAsignado = clienteExistente.servicio || clienteExistente.tipoSuscripcion || SERVICE_TYPES.MENSUALIDAD;
        cedulaCliente = clienteExistente.cedula;
      }
    }

    const nuevoRegistro = {
      id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
      placa: placaNorm,
      tipoVehiculo: tipoVeh,
      tipoServicio: servicioAsignado,
      entrada: new Date().toISOString(),
      salida: null,
      tiempoPermanencia: null,
      cobro: 0,
      pagoSuscripcion,
      estado: 'Ingresado',
      cedulaCliente
    };

    this.recordRepo.create(nuevoRegistro);
    return { exito: true, mensaje: 'Vehículo ingresado con éxito.', registro: nuevoRegistro };
  }

  _buscarClienteDeRegistro(registro, placaNorm) {
    return (registro.cedulaCliente && this.clientRepo.findByCedula(registro.cedulaCliente)) ||
      this.clientRepo.findByPlate(placaNorm) ||
      null;
  }

  _calcularCobro(registro, cliente, minutos) {
    if (esSuscripcion(registro.tipoServicio) && cliente && (cliente.estado === 'Activo' || !cliente.estado)) {
      return 0;
    }
    return this.tariffService.calcularTarifa(
      registro.tipoVehiculo,
      registro.tipoServicio,
      minutos,
      this.tariffService.obtenerTarifas()
    );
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
    const diffMinutos = calcularDiferenciaMinutos(registroActivo.entrada, ahora);
    const cliente = this._buscarClienteDeRegistro(registroActivo, placaNorm);
    const cobroPreview = this._calcularCobro(registroActivo, cliente, diffMinutos);

    return {
      exito: true,
      registro: registroActivo,
      cliente,
      ahora: ahora.toISOString(),
      diffMinutos,
      cobroPreview,
      tiempoGraciaMinutos: this.tariffService.obtenerTiempoGracia()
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
    const cliente = this._buscarClienteDeRegistro(registro, placaNorm);
    const cobro = this._calcularCobro(registro, cliente, diffMinutos);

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
