const { SERVICE_TYPES, SUBSCRIPTION_DAYS } = require('../../shared/constants');
const { normalizarPlaca } = require('../../shared/validators/plateValidator');
const {
  validarNombrePersona,
  validarTelefono,
  validarCedula
} = require('../../shared/validators/textValidator');

const DIA_MS = 24 * 60 * 60 * 1000;

function diasVigencia(servicio) {
  return SUBSCRIPTION_DAYS[servicio] || SUBSCRIPTION_DAYS[SERVICE_TYPES.MENSUALIDAD];
}

class ClientService {
  constructor(clientRepo) {
    this.clientRepo = clientRepo;
  }

  obtenerClientes() {
    return this.clientRepo.findAll();
  }

  // Valida los datos personales sin escribir nada en la base de datos.
  validarDatosCliente(datos) {
    const { nombre, cedula, telefono } = datos || {};
    if (!nombre || !cedula || !telefono) {
      return { exito: false, mensaje: 'Campos obligatorios incompletos.' };
    }
    const vNombre = validarNombrePersona(nombre, 'nombre del cliente');
    if (!vNombre.ok) return { exito: false, mensaje: vNombre.mensaje };
    const vCedula = validarCedula(cedula);
    if (!vCedula.ok) return { exito: false, mensaje: vCedula.mensaje };
    const vTelefono = validarTelefono(telefono);
    if (!vTelefono.ok) return { exito: false, mensaje: vTelefono.mensaje };

    if (this.clientRepo.findByCedula(vCedula.valor)) {
      return { exito: false, mensaje: 'Ya existe un cliente registrado con esta cédula.' };
    }

    return {
      exito: true,
      valores: { nombre: vNombre.valor, cedula: vCedula.valor, telefono: vTelefono.valor }
    };
  }

  registrarCliente(datos) {
    const validacion = this.validarDatosCliente(datos);
    if (!validacion.exito) return validacion;

    const { placa, servicio, estado, fechaInicio, fechaVencimiento } = datos || {};
    const servicioFinal = servicio || SERVICE_TYPES.MENSUALIDAD;
    const inicio = fechaInicio ? new Date(fechaInicio) : new Date();

    const nuevoCliente = {
      id: Date.now().toString(),
      ...validacion.valores,
      placa: placa ? normalizarPlaca(placa) : null,
      servicio: servicioFinal,
      estado: estado || 'Activo',
      estadoPago: 'Al día',
      mesesPendientes: 0,
      fechaInicio: inicio.toISOString(),
      // Media mensualidad = 15 días; mensualidad = 30 días.
      fechaVencimiento: fechaVencimiento ||
        new Date(inicio.getTime() + diasVigencia(servicioFinal) * DIA_MS).toISOString()
    };

    this.clientRepo.create(nuevoCliente);
    return { exito: true, cliente: nuevoCliente };
  }

  calcularEstadoCliente(cliente, fechaReferencia = new Date()) {
    if (!cliente) return { estado: 'Desconocido', alDia: false, mesesPendientes: 0, texto: 'N/A' };

    let fVenc;
    if (cliente.fechaVencimiento) {
      fVenc = new Date(cliente.fechaVencimiento);
    } else if (cliente.fechaInicio) {
      const dias = diasVigencia(cliente.servicio || cliente.tipoSuscripcion);
      fVenc = new Date(new Date(cliente.fechaInicio).getTime() + dias * DIA_MS);
    } else {
      fVenc = new Date();
    }

    const ahora = new Date(fechaReferencia);
    const diffMs = fVenc.getTime() - ahora.getTime();

    if (diffMs >= 0) {
      const diasRestantes = Math.ceil(diffMs / DIA_MS);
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

    // 1 a 30 días vencido = 1 mes pendiente; 31 a 60 = 2; y así sucesivamente.
    const diasVencido = Math.floor(Math.abs(diffMs) / DIA_MS);
    const mesesPendientes = Math.max(1, Math.ceil(diasVencido / 30));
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
