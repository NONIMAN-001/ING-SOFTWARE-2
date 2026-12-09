const { TariffService } = require('../../src/modules/tarifas/tariffService');
const { DEFAULT_TARIFFS } = require('../../src/shared/constants');

describe('TariffService - Tiempo de gracia, cálculo y actualización v2.0', () => {
  let configData = { tiempoGraciaMinutos: 6 };
  const mockTariffRepo = {
    data: JSON.parse(JSON.stringify(DEFAULT_TARIFFS)),
    getAll() { return this.data; },
    saveAll(t) { this.data = t; return true; }
  };
  const mockConfigRepo = {
    getConfig: () => configData,
    updateConfig: (partial) => { configData = { ...configData, ...partial }; return true; }
  };
  const mockAuthService = {
    verificarPasswordAdmin: (p) => p === 'ADM12345$'
  };
  const service = new TariffService(mockTariffRepo, mockAuthService, mockConfigRepo);

  beforeEach(() => {
    configData = { tiempoGraciaMinutos: 6 };
    mockTariffRepo.data = JSON.parse(JSON.stringify(DEFAULT_TARIFFS));
  });

  test('DF-01: Cobro es $0 dentro del tiempo de gracia inicial (5 min, 6 min) y cobra al superar (7 min)', () => {
    expect(service.calcularTarifa('CARRO', 'fraccion', 5)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'fraccion', 6)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'fraccion', 7)).toBe(3000);
    expect(service.calcularTarifa('MOTO', 'fraccion', 6)).toBe(0);
    expect(service.calcularTarifa('MOTO', 'fraccion', 7)).toBe(1500);
    expect(service.calcularTarifa('CARRO', 'dia', 6)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'dia', 7)).toBe(15000);
  });

  test('CP-015 / CP-016: Respeta tolerancia estricta de 6 minutos por fracción posterior', () => {
    expect(service.calcularTarifa('CARRO', 'fraccion', 60)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 65)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 66)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 67)).toBe(6000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 126)).toBe(6000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 127)).toBe(9000);
  });

  test('CP-017: Cobra tarifa plana de día para carro y moto tras superar gracia', () => {
    expect(service.calcularTarifa('CARRO', 'dia', 480)).toBe(15000);
    expect(service.calcularTarifa('MOTO', 'dia', 480)).toBe(8000);
  });

  test('DF-03 & D-06: Configura tiempo de gracia (0..59) y rechaza inválidos', () => {
    expect(service.actualizarTarifas(DEFAULT_TARIFFS, 'wrong', 10).exito).toBe(false);
    expect(service.actualizarTarifas(DEFAULT_TARIFFS, 'ADM12345$', -1).exito).toBe(false);
    expect(service.actualizarTarifas(DEFAULT_TARIFFS, 'ADM12345$', 60).exito).toBe(false);
    expect(service.actualizarTarifas(DEFAULT_TARIFFS, 'ADM12345$', 'abc').exito).toBe(false);
    expect(service.actualizarTarifas(DEFAULT_TARIFFS, 'ADM12345$', 5.5).exito).toBe(false);

    const ok = service.actualizarTarifas(DEFAULT_TARIFFS, 'ADM12345$', 10);
    expect(ok.exito).toBe(true);
    expect(service.obtenerTiempoGracia()).toBe(10);
    expect(service.calcularTarifa('CARRO', 'fraccion', 10)).toBe(0);
    expect(service.calcularTarifa('CARRO', 'fraccion', 11)).toBe(3000);
  });

  test('D-05 (Ronda 2): Calcula tarifas diferenciadas por intervalos 15/30/45/60 para CARRO y MOTO', () => {
    const nuevas = {
      CARRO: {
        fraccion15: 1500,
        fraccion30: 2500,
        fraccion45: 3500,
        fraccion60: 4500,
        dia: 18000,
        media_mensualidad: 75000,
        mensualidad: 130000
      },
      MOTO: {
        fraccion15: 800,
        fraccion30: 1200,
        fraccion45: 1600,
        fraccion60: 2000,
        dia: 9000,
        media_mensualidad: 38000,
        mensualidad: 65000
      }
    };

    const res = service.actualizarTarifas(nuevas, 'ADM12345$', 6);
    expect(res.exito).toBe(true);

    // Tiempo de gracia (<= 6 min) => $0
    expect(service.calcularTarifa('CARRO', 'fraccion', 6)).toBe(0);
    expect(service.calcularTarifa('MOTO', 'fraccion', 6)).toBe(0);

    // Intervalos 15, 30, 45, 60
    expect(service.calcularTarifa('CARRO', 'fraccion', 10)).toBe(1500);
    expect(service.calcularTarifa('CARRO', 'fraccion', 25)).toBe(2500);
    expect(service.calcularTarifa('CARRO', 'fraccion', 40)).toBe(3500);
    expect(service.calcularTarifa('CARRO', 'fraccion', 55)).toBe(4500);
    expect(service.calcularTarifa('CARRO', 'fraccion', 66)).toBe(4500); // tolerancia en hora 1
    expect(service.calcularTarifa('CARRO', 'fraccion', 67)).toBe(4500 + 1500);

    expect(service.calcularTarifa('MOTO', 'fraccion', 15)).toBe(800);
    expect(service.calcularTarifa('MOTO', 'fraccion', 30)).toBe(1200);
    expect(service.calcularTarifa('MOTO', 'fraccion', 45)).toBe(1600);
    expect(service.calcularTarifa('MOTO', 'fraccion', 60)).toBe(2000);
  });
});
