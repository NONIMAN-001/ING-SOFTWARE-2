const { normalizarPlaca } = require('../../shared/validators/plateValidator');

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

    if (!/^\d+$/.test(String(telefono).trim())) {
      return { exito: false, mensaje: 'El teléfono debe contener únicamente números.' };
    }

    const existe = this.clientRepo.findByCedula(cedula);
    if (existe) {
      return { exito: false, mensaje: 'Ya existe un cliente registrado con esta cédula.' };
    }

    const nuevoCliente = {
      id: Date.now().toString(),
      nombre: String(nombre).trim(),
      cedula: String(cedula).trim(),
      telefono: String(telefono).trim(),
      placa: placa ? normalizarPlaca(placa) : null,
      servicio: servicio || 'mensualidad',
      estado: estado || 'Activo',
      estadoPago: 'Al día',
      mesesPendientes: 0,
      fechaInicio: fechaInicio || new Date().toISOString(),
      fechaVencimiento: fechaVencimiento || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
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
