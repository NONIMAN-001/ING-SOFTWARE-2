const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const { DatabaseConnection } = require('../../src/database/connection');
const { UserRepository } = require('../../src/database/repositories/userRepository');
const { ClientRepository } = require('../../src/database/repositories/clientRepository');
const { RecordRepository } = require('../../src/database/repositories/recordRepository');
const { ClosureRepository } = require('../../src/database/repositories/closureRepository');
const { TariffRepository } = require('../../src/database/repositories/tariffRepository');
const { ConfigRepository } = require('../../src/database/repositories/configRepository');

const { AuthService } = require('../../src/modules/auth/authService');
const { TariffService } = require('../../src/modules/tarifas/tariffService');
const { ClientService } = require('../../src/modules/clientes/clientService');
const { VehicleService } = require('../../src/modules/vehiculos/vehicleService');
const { ReportService } = require('../../src/modules/reportes/reportService');

describe('Pruebas de Integración y Persistencia Cifrada - v2.0', () => {
  let tmpDir;
  let dbPath;
  let keyHex;
  let connection;
  let services;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parking-v2-test-'));
    dbPath = path.join(tmpDir, 'db.json');
    keyHex = crypto.randomBytes(32).toString('hex');
    connection = new DatabaseConnection({ dbPath, keyHex });

    const userRepo = new UserRepository(connection);
    const clientRepo = new ClientRepository(connection);
    const recordRepo = new RecordRepository(connection);
    const closureRepo = new ClosureRepository(connection);
    const tariffRepo = new TariffRepository(connection);
    const configRepo = new ConfigRepository(connection);

    const authService = new AuthService(userRepo, configRepo);
    const tariffService = new TariffService(tariffRepo, authService);
    const clientService = new ClientService(clientRepo);
    const vehicleService = new VehicleService(recordRepo, clientRepo, tariffService, clientService);
    const reportService = new ReportService(
      recordRepo,
      clientRepo,
      closureRepo,
      tariffService,
      clientService,
      authService
    );

    services = { authService, tariffService, clientService, vehicleService, reportService, userRepo };
  });

  afterEach(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('Cifra db.json con AES-256-GCM en disco y no guarda contraseñas en texto plano (CP-005)', () => {
    const rawOnDisk = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    expect(rawOnDisk.encrypted).toBe(true);
    expect(rawOnDisk.alg).toBe('aes-256-gcm');
    expect(rawOnDisk.iv).toBeDefined();
    expect(rawOnDisk.authTag).toBeDefined();

    const usuarios = services.userRepo.findAll();
    expect(usuarios.length).toBeGreaterThan(0);
    usuarios.forEach((u) => {
      expect(u.password).toBeUndefined();
      expect(u.clave).toBeDefined();
      expect(u.clave.length).toBe(64);
    });
  });

  test('Flujo completo entrada -> salida -> cobro y persistencia entre instancias', () => {
    const entry = services.vehicleService.registrarEntrada('abc-123', 'CARRO', 'fraccion');
    expect(entry.exito).toBe(true);
    expect(services.vehicleService.estaPlacaDentro('ABC123')).toBe(true);

    const exit = services.vehicleService.registrarSalida('ABC123');
    expect(exit.exito).toBe(true);
    expect(exit.datosCobro.cobro).toBe(3000);
    expect(services.vehicleService.estaPlacaDentro('ABC123')).toBe(false);

    // Nueva instancia leyendo el mismo archivo cifrado
    const conn2 = new DatabaseConnection({ dbPath, keyHex });
    const recRepo2 = new RecordRepository(conn2);
    expect(recRepo2.findAll().length).toBe(1);
    expect(recRepo2.findAll()[0].cobro).toBe(3000);
  });

  test('CP-029 / CP-030: Vaciado diario conserva clientes de mensualidad y crea respaldo', () => {
    services.clientService.registrarCliente({
      nombre: 'Cliente Mensual',
      cedula: '1000000001',
      telefono: '3000000001',
      placa: 'JKL222',
      servicio: 'mensualidad'
    });
    services.vehicleService.registrarEntrada('ABC123', 'CARRO', 'fraccion');

    const fail = services.reportService.vaciarRegistrosDia('clave_incorrecta');
    expect(fail.exito).toBe(false);

    const ok = services.reportService.vaciarRegistrosDia('ADM12345$');
    expect(ok.exito).toBe(true);
    expect(ok.registrosEliminados).toBe(1);
    expect(ok.clientesConservados).toBe(1);
    expect(services.reportService.obtenerCierresDelMes().length).toBe(1);
    expect(connection.backupManager.listBackups().length).toBeGreaterThanOrEqual(1);
  });

  test('CP-035: Tolera archivo db.json corrupto sin colapsar', () => {
    fs.writeFileSync(dbPath, '{corrupto_json', 'utf8');
    const data = connection.read();
    expect(data.corrupto).toBe(true);
    expect(Array.isArray(data.usuarios)).toBe(true);
  });
});
