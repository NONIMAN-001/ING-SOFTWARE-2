const { TariffService } = require('../../src/modules/tarifas/tariffService');
const { DEFAULT_TARIFFS } = require('../../src/shared/constants');

function crearServicio() {
  const tariffRepo = {
    data: JSON.parse(JSON.stringify(DEFAULT_TARIFFS)),
    getAll() { return this.data; },
    saveAll(t) { this.data = t; return true; }
  };
  const configRepo = {
    config: {},
    getConfig() { return this.config; },
    updateConfig(p) { this.config = { ...this.config, ...p }; return true; }
  };
  const authService = { verificarPasswordAdmin: (p) => p === 'ADM12345$' };
  return { service: new TariffService(tariffRepo, authService, configRepo), tariffRepo, configRepo };
}

describe('TariffService - Cálculo y actualización de tarifas v2.1', () => {
  test('CP22 / CP24: dentro de los 6 minutos de prórroga el cobro es $0', () => {
    const { service } = crearServicio();
    expect(service.calcularTarifa('CARRO', 'fraccion', 0)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'fraccion', 1)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'fraccion', 6)).toBe(0);
    expect(service.calcularTarifa('MOTO', 'fraccion', 5)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'dia', 3)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'fraccion', 7)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'dia', 7)).toBe(15000);
  });

  test('Respeta la tolerancia de 6 minutos en cada hora siguiente', () => {
    const { service } = crearServicio();
    expect(service.calcularTarifa('CARRO', 'fraccion', 60)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 66)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 67)).toBe(6000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 126)).toBe(6000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 127)).toBe(9000);
  });

  test('Las suscripciones no aplican prórroga (se cobra la tarifa del servicio)', () => {
    const { service } = crearServicio();
    expect(service.calcularTarifa('CARRO', 'mensualidad', 0)).toBe(120000);
    expect(service.calcularTarifa('MOTO', 'media_mensualidad', 0)).toBe(35000);
  });

  test('El tiempo de prórroga es configurable por el administrador', () => {
    const { service } = crearServicio();
    expect(service.obtenerTolerancia()).toBe(6);

    const ok = service.actualizarTarifas(DEFAULT_TARIFFS, 'ADM12345$', 10);
    expect(ok.exito).toBe(true);
    expect(service.obtenerTolerancia()).toBe(10);
    expect(service.calcularTarifa('CARRO', 'fraccion', 10)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'fraccion', 11)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 70)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 71)).toBe(6000);

    expect(service.actualizarTarifas(DEFAULT_TARIFFS, 'ADM12345$', 60).exito).toBe(false);
    expect(service.actualizarTarifas(DEFAULT_TARIFFS, 'ADM12345$', 'diez').exito).toBe(false);
    expect(service.obtenerTolerancia()).toBe(10);
  });

  test('CP29 / CP30 / CP31: requiere clave admin y rechaza negativos, cero y texto sin guardar nada', () => {
    const { service, tariffRepo } = crearServicio();
    const antes = JSON.stringify(tariffRepo.data);

    expect(service.actualizarTarifas(DEFAULT_TARIFFS, 'wrong').exito).toBe(false);

    const invalidos = [-5000, 0, 'Tres mil', '', '3000.5', 'Infinity'];
    invalidos.forEach((valor) => {
      const res = service.actualizarTarifas({
        CARRO: { ...DEFAULT_TARIFFS.CARRO, fraccion: valor },
        MOTO: DEFAULT_TARIFFS.MOTO
      }, 'ADM12345$');
      expect(res.exito).toBe(false);
    });
    expect(JSON.stringify(tariffRepo.data)).toBe(antes);

    const ok = service.actualizarTarifas({
      CARRO: { fraccion: 4000, dia: 16000, media_mensualidad: 75000, mensualidad: 130000 },
      MOTO: DEFAULT_TARIFFS.MOTO
    }, 'ADM12345$');
    expect(ok.exito).toBe(true);
    expect(service.calcularTarifa('CARRO', 'fraccion', 60)).toBe(4000);
  });
});
