const { TariffService } = require('../../src/modules/tarifas/tariffService');
const { DEFAULT_TARIFFS } = require('../../src/shared/constants');

describe('TariffService - Cálculo y actualización de tarifas v2.0', () => {
  const mockTariffRepo = {
    data: JSON.parse(JSON.stringify(DEFAULT_TARIFFS)),
    getAll() { return this.data; },
    saveAll(t) { this.data = t; return true; }
  };
  const mockAuthService = {
    verificarPasswordAdmin: (p) => p === 'ADM12345$'
  };
  const service = new TariffService(mockTariffRepo, mockAuthService);

  test('CP-015 / CP-016: Respeta tolerancia estricta de 6 minutos por fracción', () => {
    expect(service.calcularTarifa('CARRO', 'fraccion', 60)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 65)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 66)).toBe(3000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 67)).toBe(6000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 126)).toBe(6000);
    expect(service.calcularTarifa('CARRO', 'fraccion', 127)).toBe(9000);
  });

  test('CP-017: Cobra tarifa plana de día para carro y moto', () => {
    expect(service.calcularTarifa('CARRO', 'dia', 480)).toBe(15000);
    expect(service.calcularTarifa('MOTO', 'dia', 480)).toBe(8000);
  });

  test('Actualización de tarifas requiere clave admin y valores positivos', () => {
    const badAuth = service.actualizarTarifas(DEFAULT_TARIFFS, 'wrong');
    expect(badAuth.exito).toBe(false);

    const badVal = service.actualizarTarifas({
      CARRO: { fraccion: 0, dia: 15000, media_mensualidad: 70000, mensualidad: 120000 },
      MOTO: DEFAULT_TARIFFS.MOTO
    }, 'ADM12345$');
    expect(badVal.exito).toBe(false);

    const ok = service.actualizarTarifas({
      CARRO: { fraccion: 3500, dia: 16000, media_mensualidad: 75000, mensualidad: 130000 },
      MOTO: DEFAULT_TARIFFS.MOTO
    }, 'ADM12345$');
    expect(ok.exito).toBe(true);
    expect(service.calcularTarifa('CARRO', 'fraccion', 60)).toBe(3500);
  });
});
