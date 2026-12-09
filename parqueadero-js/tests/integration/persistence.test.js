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
  let repos;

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
    const tariffService = new TariffService(tariffRepo, authService, configRepo);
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
    repos = { recordRepo, clientRepo };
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

    const usuarios = services.userRepo.findAll();
    expect(usuarios.length).toBeGreaterThan(0);
    usuarios.forEach((u) => {
      expect(u.password).toBeUndefined();
      expect(u.clave).toBeDefined();
      expect(u.clave.length).toBe(64);
    });
  });

  test('DF-01 + Persistencia: Cobro $0 dentro de 6 min y cobro real tras 7 min entre instancias', () => {
    const entry = services.vehicleService.registrarEntrada('abc123', 'CARRO', 'fraccion');
    expect(entry.exito).toBe(true);

    // Salida a los 5 minutos -> $0
    const entradaDate = new Date(entry.registro.entrada);
    const salida5m = new Date(entradaDate.getTime() + 5 * 60000).toISOString();
    const exitGracia = services.vehicleService.registrarSalida('ABC123', salida5m);
    expect(exitGracia.exito).toBe(true);
    expect(exitGracia.datosCobro.cobro).toBe(0);

    // Nuevo ingreso con salida a los 10 minutos -> $3000
    const entry2 = services.vehicleService.registrarEntrada('DEF456', 'CARRO', 'fraccion');
    const salida10m = new Date(new Date(entry2.registro.entrada).getTime() + 10 * 60000).toISOString();
    const exitCobrado = services.vehicleService.registrarSalida('DEF456', salida10m);
    expect(exitCobrado.datosCobro.cobro).toBe(3000);

    const conn2 = new DatabaseConnection({ dbPath, keyHex });
    const recRepo2 = new RecordRepository(conn2);
    expect(recRepo2.findAll().length).toBe(2);
  });

  test('D-08 & DF-05: Limpiar historial solo borra normal/día cobrados y conserva activos y mensualidades', () => {
    // 1. Cliente frecuente mensualidad + ingreso mensualidad
    services.vehicleService.registrarEntrada('MEN111', 'CARRO', 'mensualidad', {
      nombre: 'Cliente Mensual',
      cedula: '1000000001',
      telefono: '3000000001'
    });

    // 2. Vehículo normal adentro (sin salida ni cobro)
    services.vehicleService.registrarEntrada('ACT222', 'CARRO', 'fraccion');

    // 3. Vehículo normal cobrado (> 6 min)
    const ent3 = services.vehicleService.registrarEntrada('COB333', 'CARRO', 'fraccion');
    services.vehicleService.registrarSalida(
      'COB333',
      new Date(new Date(ent3.registro.entrada).getTime() + 15 * 60000).toISOString()
    );

    // 4. Vehículo día cobrado (> 6 min)
    const ent4 = services.vehicleService.registrarEntrada('DIA444', 'MOTO', 'dia');
    services.vehicleService.registrarSalida(
      'DIA444',
      new Date(new Date(ent4.registro.entrada).getTime() + 15 * 60000).toISOString()
    );

    // Verificar DF-05: ticket de resumen antes de limpiar (no cuenta ACT222 sin cobrar)
    const resumen = services.reportService.obtenerResumenTicketGanancias();
    expect(resumen.modalidades.normal.cantidad).toBe(1);
    expect(resumen.modalidades.normal.ganancias).toBe(3000);
    expect(resumen.modalidades.dia.cantidad).toBe(1);
    expect(resumen.modalidades.dia.ganancias).toBe(8000);
    expect(resumen.modalidades.mensualidad.cantidad).toBe(1);

    // Ejecutar limpieza (D-08)
    const fail = services.reportService.vaciarRegistrosDia('clave_incorrecta');
    expect(fail.exito).toBe(false);

    const ok = services.reportService.vaciarRegistrosDia('ADM12345$');
    expect(ok.exito).toBe(true);
    expect(ok.registrosEliminados).toBe(2); // Solo COB333 y DIA444
    expect(ok.gananciasFinales).toBe(11000);
    expect(ok.clientesConservados).toBe(1);

    const restantes = repos.recordRepo.findAll();
    const placasRestantes = restantes.map((r) => r.placa);
    expect(placasRestantes).toContain('ACT222'); // Activo conservado
    expect(placasRestantes).toContain('MEN111'); // Mensualidad conservada
    expect(placasRestantes).not.toContain('COB333');
    expect(placasRestantes).not.toContain('DIA444');
  });

  test('CP-035: Tolera archivo db.json corrupto sin colapsar', () => {
    fs.writeFileSync(dbPath, '{corrupto_json', 'utf8');
    const data = connection.read();
    expect(data.corrupto).toBe(true);
    expect(Array.isArray(data.usuarios)).toBe(true);
  });

  test('D-02 (Ronda 2): Renovación anticipada de mensualidad y media mensualidad conserva días restantes y cobra tarifa', () => {
    const reg = services.clientService.registrarCliente({
      nombre: 'Pedro Ruiz',
      cedula: '1009998887',
      telefono: '3001112233',
      placa: 'REN123',
      servicio: 'mensualidad'
    });
    expect(reg.exito).toBe(true);
    const vencInicial = new Date(reg.cliente.fechaVencimiento).getTime();

    const ren = services.clientService.renovarSuscripcion(
      { placa: 'REN123', tipoVehiculo: 'CARRO', tipoServicio: 'mensualidad' },
      services.tariffService,
      repos.recordRepo
    );
    expect(ren.exito).toBe(true);
    expect(ren.cobro).toBe(120000);
    expect(ren.diasAgregados).toBe(30);
    const vencNuevo = new Date(ren.fechaVencimiento).getTime();
    // La nueva vigencia debe sumar 30 días sobre el vencimiento anterior (sin perder días)
    expect(Math.round((vencNuevo - vencInicial) / (24 * 60 * 60 * 1000))).toBe(30);

    // Media mensualidad suma 15 días sobre la vigencia actual
    const renMedia = services.clientService.renovarSuscripcion(
      { placa: 'REN123', tipoVehiculo: 'CARRO', tipoServicio: 'media_mensualidad' },
      services.tariffService,
      repos.recordRepo
    );
    expect(renMedia.exito).toBe(true);
    expect(renMedia.cobro).toBe(70000);
    expect(renMedia.diasAgregados).toBe(15);
    const vencFinal = new Date(renMedia.fechaVencimiento).getTime();
    expect(Math.round((vencFinal - vencNuevo) / (24 * 60 * 60 * 1000))).toBe(15);
  });

  test('D-05 (Ronda 2): Persiste tarifas de 15/30/45/60 min entre reinicios de DatabaseConnection', () => {
    const res = services.tariffService.actualizarTarifas(
      {
        CARRO: {
          fraccion15: 1200,
          fraccion30: 2200,
          fraccion45: 3200,
          fraccion60: 4200,
          dia: 16000,
          media_mensualidad: 72000,
          mensualidad: 125000
        },
        MOTO: {
          fraccion15: 700,
          fraccion30: 1100,
          fraccion45: 1500,
          fraccion60: 1900,
          dia: 8500,
          media_mensualidad: 36000,
          mensualidad: 62000
        }
      },
      'ADM12345$',
      8
    );
    expect(res.exito).toBe(true);

    const conn2 = new DatabaseConnection({ dbPath, keyHex });
    const tariffRepo2 = new TariffRepository(conn2);
    const configRepo2 = new ConfigRepository(conn2);
    const ts2 = new TariffService(tariffRepo2, services.authService, configRepo2);
    expect(ts2.obtenerTiempoGracia()).toBe(8);
    expect(ts2.calcularTarifa('CARRO', 'fraccion', 8)).toBe(0);
    expect(ts2.calcularTarifa('CARRO', 'fraccion', 15)).toBe(1200);
    expect(ts2.calcularTarifa('MOTO', 'fraccion', 30)).toBe(1100);
  });

  test('Restaura respaldo cifrado válido tras corrupción de db.json', () => {
    services.vehicleService.registrarEntrada('BCK123', 'CARRO', 'fraccion');
    const backupFile = connection.createBackup('manual-test');
    expect(backupFile).toBeTruthy();

    fs.writeFileSync(dbPath, '{corrupto_json', 'utf8');
    expect(connection.read().corrupto).toBe(true);

    const restored = connection.restoreLatestBackup();
    expect(restored.exito).toBe(true);
    expect(repos.recordRepo.findAll().some((r) => r.placa === 'BCK123')).toBe(true);
  });
});
