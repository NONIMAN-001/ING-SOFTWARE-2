const {
  FRACTION_DURATION_MINUTES,
  FRACTION_TOLERANCE_MINUTES,
  MIN_TOLERANCE_MINUTES,
  MAX_TOLERANCE_MINUTES,
  SERVICE_TYPES
} = require('../../shared/constants');
const { validarTarifa, validarTolerancia } = require('../../shared/validators/tariffValidator');

class TariffService {
  constructor(tariffRepo, authService, configRepo = null) {
    this.tariffRepo = tariffRepo;
    this.authService = authService;
    this.configRepo = configRepo;
  }

  obtenerTarifas() {
    return this.tariffRepo.getAll();
  }

  obtenerTiempoGracia() {
    if (this.configRepo) {
      const cfg = this.configRepo.getConfig();
      const val = cfg && cfg.tiempoGraciaMinutos;
      if (val !== undefined && val !== null && val !== '') {
        if (validarTolerancia(val)) {
          return Number(val);
        }
      }
    }
    return FRACTION_TOLERANCE_MINUTES;
  }

  validarTiempoGracia(valor) {
    return validarTolerancia(valor);
  }

  _sanitizarVehiculoTarifas(inputVehiculo) {
    const f15 = inputVehiculo.fraccion15 ?? inputVehiculo.fraccion;
    const f30 = inputVehiculo.fraccion30 ?? inputVehiculo.fraccion;
    const f45 = inputVehiculo.fraccion45 ?? inputVehiculo.fraccion;
    const f60 = inputVehiculo.fraccion60 ?? inputVehiculo.fraccion;

    const campos = {
      fraccion15: f15,
      fraccion30: f30,
      fraccion45: f45,
      fraccion60: f60,
      dia: inputVehiculo.dia,
      media_mensualidad: inputVehiculo.media_mensualidad,
      mensualidad: inputVehiculo.mensualidad
    };

    for (const [nombre, valor] of Object.entries(campos)) {
      if (!validarTarifa(valor)) {
        return {
          ok: false,
          mensaje: `Valor de tarifa inválido para ${nombre}. Debe ser un entero positivo.`
        };
      }
    }

    return {
      ok: true,
      tarifa: {
        fraccion15: Number(f15),
        fraccion30: Number(f30),
        fraccion45: Number(f45),
        fraccion60: Number(f60),
        fraccion: Number(f60),
        dia: Number(inputVehiculo.dia),
        media_mensualidad: Number(inputVehiculo.media_mensualidad),
        mensualidad: Number(inputVehiculo.mensualidad)
      }
    };
  }

  actualizarTarifas(nuevasTarifas, passwordAdmin, tiempoGraciaMinutos = null) {
    if (!this.authService.verificarPasswordAdmin(passwordAdmin)) {
      return { exito: false, mensaje: 'Contraseña de autorización incorrecta.' };
    }

    const sanitizadas = {};
    for (const tipo of ['CARRO', 'MOTO']) {
      if (!nuevasTarifas || !nuevasTarifas[tipo]) {
        return { exito: false, mensaje: `Faltan tarifas para ${tipo}.` };
      }
      const res = this._sanitizarVehiculoTarifas(nuevasTarifas[tipo]);
      if (!res.ok) {
        return { exito: false, mensaje: `${tipo}: ${res.mensaje}` };
      }
      sanitizadas[tipo] = res.tarifa;
    }

    if (tiempoGraciaMinutos !== null && tiempoGraciaMinutos !== undefined) {
      if (!this.validarTiempoGracia(tiempoGraciaMinutos)) {
        return {
          exito: false,
          mensaje: `El tiempo de gracia debe ser un número entero entre ${MIN_TOLERANCE_MINUTES} y ${MAX_TOLERANCE_MINUTES} minutos.`
        };
      }
    }

    const ok = this.tariffRepo.saveAll(sanitizadas);
    if (!ok) {
      return { exito: false, mensaje: 'Ocurrió un problema escribiendo en la base de datos.' };
    }

    if (this.configRepo && tiempoGraciaMinutos !== null && tiempoGraciaMinutos !== undefined) {
      const okGracia = this.configRepo.updateConfig({
        tiempoGraciaMinutos: Number(String(tiempoGraciaMinutos).trim())
      });
      if (!okGracia) {
        return {
          exito: false,
          mensaje: 'Las tarifas se guardaron, pero no se pudo guardar el tiempo de gracia.'
        };
      }
    }

    return {
      exito: true,
      tarifas: sanitizadas,
      tiempoGraciaMinutos: this.obtenerTiempoGracia()
    };
  }

  /**
   * Calcula el valor a cobrar.
   * - Dentro del tiempo de prórroga (minutos <= tolerancia) el cobro de fracción o día es $0.
   * - Fracción: se cobra por hora; los minutos sobrantes mayores a la tolerancia suman otra fracción.
   */
  calcularTarifa(
    tipoVehiculo,
    tipoServicio,
    minutos,
    tarifasCustom = null,
    duracionFraccion = FRACTION_DURATION_MINUTES,
    tiempoGraciaOverride = null
  ) {
    const tarifas = tarifasCustom || this.tariffRepo.getAll();
    const precios = tarifas ? tarifas[tipoVehiculo] : null;
    if (!precios) return 0;

    const tiempoGracia =
      tiempoGraciaOverride !== null && tiempoGraciaOverride !== undefined
        ? Number(tiempoGraciaOverride)
        : this.obtenerTiempoGracia();
    const mins = Math.max(0, Math.floor(Number(minutos) || 0));

    if (tipoServicio === SERVICE_TYPES.FRACCION || tipoServicio === 'COMUN') {
      if (mins <= tiempoGracia) {
        return 0;
      }

      const p15 = Number(precios.fraccion15 ?? precios.fraccion ?? 0);
      const p30 = Number(precios.fraccion30 ?? p15);
      const p45 = Number(precios.fraccion45 ?? p30);
      const p60 = Number(precios.fraccion60 ?? precios.fraccion ?? p45);

      const horasCompletas = Math.floor(mins / duracionFraccion);
      const sobrantes = mins % duracionFraccion;
      let total = horasCompletas * p60;

      if (horasCompletas > 0 && sobrantes <= tiempoGracia) {
        return total;
      }

      if (sobrantes > 0) {
        if (duracionFraccion === 60) {
          if (sobrantes <= 15) total += p15;
          else if (sobrantes <= 30) total += p30;
          else if (sobrantes <= 45) total += p45;
          else total += p60;
        } else {
          total += p60;
        }
      }

      return total;
    }

    if (tipoServicio === SERVICE_TYPES.DIA) {
      if (mins <= tiempoGracia) {
        return 0;
      }
      return precios.dia || 0;
    }

    if (tipoServicio === SERVICE_TYPES.MEDIA_MENSUALIDAD) return precios.media_mensualidad || 0;
    if (tipoServicio === SERVICE_TYPES.MENSUALIDAD) return precios.mensualidad || 0;

    return 0;
  }
}

module.exports = { TariffService };
