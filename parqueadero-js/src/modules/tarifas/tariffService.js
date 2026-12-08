const {
  FRACTION_DURATION_MINUTES,
  FRACTION_TOLERANCE_MINUTES,
  MIN_TOLERANCE_MINUTES,
  MAX_TOLERANCE_MINUTES,
  SERVICE_TYPES
} = require('../../shared/constants');
const { validarTarifa, validarTolerancia } = require('../../shared/validators/tariffValidator');

const TIPOS = ['CARRO', 'MOTO'];
const CAMPOS = ['fraccion', 'dia', 'media_mensualidad', 'mensualidad'];
const NOMBRES_CAMPO = {
  fraccion: 'fracción',
  dia: 'día',
  media_mensualidad: 'media mensualidad',
  mensualidad: 'mensualidad'
};

class TariffService {
  constructor(tariffRepo, authService, configRepo = null) {
    this.tariffRepo = tariffRepo;
    this.authService = authService;
    this.configRepo = configRepo;
  }

  obtenerTarifas() {
    return this.tariffRepo.getAll();
  }

  obtenerTolerancia() {
    if (!this.configRepo) return FRACTION_TOLERANCE_MINUTES;
    const config = this.configRepo.getConfig() || {};
    return validarTolerancia(config.toleranciaMinutos)
      ? Number(config.toleranciaMinutos)
      : FRACTION_TOLERANCE_MINUTES;
  }

  // Valida todos los campos antes de escribir: si uno solo es inválido no se guarda nada.
  actualizarTarifas(nuevasTarifas, passwordAdmin, toleranciaMinutos = undefined) {
    if (!this.authService.verificarPasswordAdmin(passwordAdmin)) {
      return { exito: false, mensaje: 'Contraseña de autorización incorrecta.' };
    }

    for (const tipo of TIPOS) {
      if (!nuevasTarifas || !nuevasTarifas[tipo]) {
        return { exito: false, mensaje: `Faltan tarifas para ${tipo}.` };
      }
      for (const campo of CAMPOS) {
        if (!validarTarifa(nuevasTarifas[tipo][campo])) {
          return {
            exito: false,
            mensaje: `La tarifa de ${NOMBRES_CAMPO[campo]} para ${tipo} debe ser un número entero mayor a 0, sin letras ni signos.`
          };
        }
      }
    }

    const cambiaTolerancia = toleranciaMinutos !== undefined && toleranciaMinutos !== null && toleranciaMinutos !== '';
    if (cambiaTolerancia && !validarTolerancia(toleranciaMinutos)) {
      return {
        exito: false,
        mensaje: `El tiempo de prórroga debe ser un número entero entre ${MIN_TOLERANCE_MINUTES} y ${MAX_TOLERANCE_MINUTES} minutos.`
      };
    }

    const sanitizadas = {};
    for (const tipo of TIPOS) {
      sanitizadas[tipo] = {};
      for (const campo of CAMPOS) {
        sanitizadas[tipo][campo] = Number(String(nuevasTarifas[tipo][campo]).trim());
      }
    }

    const ok = this.tariffRepo.saveAll(sanitizadas);
    if (!ok) {
      return { exito: false, mensaje: 'Ocurrió un problema escribiendo en la base de datos.' };
    }

    if (cambiaTolerancia && this.configRepo) {
      const okTol = this.configRepo.updateConfig({ toleranciaMinutos: Number(String(toleranciaMinutos).trim()) });
      if (!okTol) {
        return { exito: false, mensaje: 'Las tarifas se guardaron, pero no se pudo guardar el tiempo de prórroga.' };
      }
    }

    return { exito: true, tarifas: sanitizadas, toleranciaMinutos: this.obtenerTolerancia() };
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
    toleranciaCustom = null
  ) {
    const tarifas = tarifasCustom || this.tariffRepo.getAll();
    const precios = tarifas ? tarifas[tipoVehiculo] : null;
    if (!precios) return 0;

    const tolerancia = toleranciaCustom !== null && toleranciaCustom !== undefined
      ? Number(toleranciaCustom)
      : this.obtenerTolerancia();
    const mins = Math.max(0, Math.floor(Number(minutos) || 0));
    const esFraccion = tipoServicio === SERVICE_TYPES.FRACCION || tipoServicio === 'COMUN';

    if ((esFraccion || tipoServicio === SERVICE_TYPES.DIA) && mins <= tolerancia) {
      return 0;
    }

    if (esFraccion) {
      let cantidadFracciones = Math.floor(mins / duracionFraccion);
      const minutosSobrantes = mins % duracionFraccion;

      if (minutosSobrantes > tolerancia) {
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
