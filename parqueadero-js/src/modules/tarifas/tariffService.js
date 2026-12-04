const {
  FRACTION_DURATION_MINUTES,
  FRACTION_TOLERANCE_MINUTES,
  SERVICE_TYPES
} = require('../../shared/constants');
const { validarTarifa } = require('../../shared/validators/tariffValidator');

class TariffService {
  constructor(tariffRepo, authService) {
    this.tariffRepo = tariffRepo;
    this.authService = authService;
  }

  obtenerTarifas() {
    return this.tariffRepo.getAll();
  }

  actualizarTarifas(nuevasTarifas, passwordAdmin) {
    if (!this.authService.verificarPasswordAdmin(passwordAdmin)) {
      return { exito: false, mensaje: 'Contraseña de autorización incorrecta.' };
    }

    const tipos = ['CARRO', 'MOTO'];
    const campos = ['fraccion', 'dia', 'media_mensualidad', 'mensualidad'];

    for (const tipo of tipos) {
      if (!nuevasTarifas || !nuevasTarifas[tipo]) {
        return { exito: false, mensaje: `Faltan tarifas para ${tipo}.` };
      }
      for (const campo of campos) {
        if (!validarTarifa(nuevasTarifas[tipo][campo])) {
          return { exito: false, mensaje: `Valor de tarifa inválido para ${tipo}.${campo}.` };
        }
      }
    }

    const sanitizadas = {
      CARRO: {
        fraccion: Number(nuevasTarifas.CARRO.fraccion),
        dia: Number(nuevasTarifas.CARRO.dia),
        media_mensualidad: Number(nuevasTarifas.CARRO.media_mensualidad),
        mensualidad: Number(nuevasTarifas.CARRO.mensualidad)
      },
      MOTO: {
        fraccion: Number(nuevasTarifas.MOTO.fraccion),
        dia: Number(nuevasTarifas.MOTO.dia),
        media_mensualidad: Number(nuevasTarifas.MOTO.media_mensualidad),
        mensualidad: Number(nuevasTarifas.MOTO.mensualidad)
      }
    };

    const ok = this.tariffRepo.saveAll(sanitizadas);
    return ok
      ? { exito: true, tarifas: sanitizadas }
      : { exito: false, mensaje: 'Ocurrió un problema escribiendo en la base de datos.' };
  }

  calcularTarifa(
    tipoVehiculo,
    tipoServicio,
    minutos,
    tarifasCustom = null,
    duracionFraccion = FRACTION_DURATION_MINUTES
  ) {
    const tarifas = tarifasCustom || this.tariffRepo.getAll();
    const precios = tarifas ? tarifas[tipoVehiculo] : null;
    if (!precios) return 0;

    if (tipoServicio === SERVICE_TYPES.FRACCION || tipoServicio === 'COMUN') {
      let cantidadFracciones = Math.floor(minutos / duracionFraccion);
      const minutosSobrantes = minutos % duracionFraccion;

      if (minutosSobrantes > FRACTION_TOLERANCE_MINUTES) {
        cantidadFracciones += 1;
      }

      if (cantidadFracciones === 0) {
        cantidadFracciones = 1;
      }

      return cantidadFracciones * (precios.fraccion || 0);
    }

    if (tipoServicio === SERVICE_TYPES.DIA) return precios.dia || 0;
    if (tipoServicio === SERVICE_TYPES.MEDIA_MENSUALIDAD) return precios.media_mensualidad || 0;
    if (tipoServicio === SERVICE_TYPES.MENSUALIDAD) return precios.mensualidad || 0;

    return 0;
  }
}

module.exports = { TariffService };
