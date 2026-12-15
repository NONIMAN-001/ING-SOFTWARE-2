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
const { UserService } = require('../../src/modules/usuarios/userService');

describe('Pruebas de Integración y Persistencia Cifrada - v2.1', () => {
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
    const userService = new UserService(userRepo, authService);

    services = {
      authService, tariffService, clientService, vehicleService, reportService, userService, userRepo, recordRepo, clientRepo
    };
    repos = { recordRepo, clientRepo };
  });

  afterEach(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  function salidaTras(placa, minutos) {
    const r = services.recordRepo.findActiveByPlate(placa);
    return services.vehicleService.registrarSalida(placa, new Date(new Date(r.entrada).getTime() + minutos * 60000));
  }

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

    // Sale 61 minutos después: 1 hora cobrada (el minuto 61 está dentro de la tolerancia).
    const exit = salidaTras('ABC123', 61);
    expect(exit.exito).toBe(true);
    expect(exit.datosCobro.cobro).toBe(3000);
    expect(services.vehicleService.estaPlacaDentro('ABC123')).toBe(false);

    const conn2 = new DatabaseConnection({ dbPath, keyHex });
    const recRepo2 = new RecordRepository(conn2);
    expect(recRepo2.findAll().length).toBe(1);
  });

  test('CP22 / CP24: un vehículo cobrado dentro de los 6 minutos de prórroga paga $0', () => {
    expect(services.vehicleService.registrarEntrada('ABC123', 'CARRO', 'fraccion').exito).toBe(true);
    expect(services.vehicleService.previsualizarSalida('ABC123').cobroPreview).toBe(0);
    expect(salidaTras('ABC123', 6).datosCobro.cobro).toBe(0);

    services.vehicleService.registrarEntrada('DEF456', 'CARRO', 'fraccion');
    expect(salidaTras('DEF456', 7).datosCobro.cobro).toBe(3000);
  });

  test('CP15: rechaza placas 123456, AB123 y ABC@#$ al registrar', () => {
    ['123456', 'AB123', 'ABC@#$', '   '].forEach((placa) => {
      expect(services.vehicleService.registrarEntrada(placa, 'CARRO', 'fraccion').exito).toBe(false);
    });
    expect(services.vehicleService.registrarEntrada('XYZ98E', 'MOTO', 'dia').exito).toBe(true);
    expect(services.recordRepo.findAll().length).toBe(1);
  });

  test('CP16: un nombre con <script> se rechaza y no se guarda nada', () => {
    const res = services.vehicleService.registrarEntrada('GHI789', 'CARRO', 'mensualidad', {
      nombre: "<script>alert('hackeado')</script>", cedula: '1000000009', telefono: '3000000009'
    });
    expect(res.exito).toBe(false);
    expect(services.clientRepo.findAll().length).toBe(0);
    expect(services.recordRepo.findAll().length).toBe(0);

    const fraccion = services.vehicleService.registrarEntrada('GHI789', 'CARRO', 'fraccion', {
      nombre: "<script>alert('hackeado')</script>", cedula: '', telefono: ''
    });
    expect(fraccion.exito).toBe(false);
  });

  test('CP19 / CP20 / CP47: mensualidad liquida $0 y media mensualidad vence a los 15 días', () => {
    const men = services.vehicleService.registrarEntrada('DEF456', 'CARRO', 'mensualidad', {
      nombre: 'Juan Pérez', cedula: '1000000001', telefono: '3000000001'
    });
    expect(men.exito).toBe(true);
    expect(men.registro.pagoSuscripcion).toBe(120000);
    expect(services.vehicleService.previsualizarSalida('DEF456').cobroPreview).toBe(0);
    expect(services.vehicleService.registrarSalida('DEF456').datosCobro.cobro).toBe(0);

    const media = services.vehicleService.registrarEntrada('ABC12D', 'MOTO', 'media_mensualidad', {
      nombre: 'María Gómez', cedula: '1000000002', telefono: '3000000002'
    });
    expect(media.exito).toBe(true);
    const cliente = services.clientRepo.findByCedula('1000000002');
    const dias = (new Date(cliente.fechaVencimiento) - new Date(cliente.fechaInicio)) / 86400000;
    expect(dias).toBe(15);
  });

  test('CB-16: rechazar una placa duplicada no deja clientes creados', () => {
    services.vehicleService.registrarEntrada('ABC123', 'CARRO', 'fraccion');
    const dup = services.vehicleService.registrarEntrada('ABC123', 'CARRO', 'mensualidad', {
      nombre: 'Otro Cliente', cedula: '1000000003', telefono: '3000000003'
    });
    expect(dup.exito).toBe(false);
    expect(services.clientRepo.findAll().length).toBe(0);
  });

  test('CB-26 / DEF-007: meses pendientes en el límite de 30 días', () => {
    const ref = new Date('2026-12-08T12:00:00Z');
    const venc = (dias) => ({ fechaVencimiento: new Date(ref.getTime() - dias * 86400000).toISOString() });
    const meses = [1, 29, 30, 31, 60, 61].map(
      (d) => services.clientService.calcularEstadoCliente(venc(d), ref).mesesPendientes
    );
    expect(meses).toEqual([1, 1, 1, 2, 2, 3]);
  });

  test('Ticket de ganancias del día: agrupa Fracción/Día, Mensualidades y totales', () => {
    const vs = services.vehicleService;
    vs.registrarEntrada('AAA111', 'CARRO', 'fraccion');
    salidaTras('AAA111', 61); // $3.000
    vs.registrarEntrada('BBB222', 'MOTO', 'fraccion');
    salidaTras('BBB222', 130); // 3 fracciones de moto = $4.500
    vs.registrarEntrada('CCC333', 'CARRO', 'dia');
    salidaTras('CCC333', 300); // $15.000
    vs.registrarEntrada('DDD444', 'CARRO', 'fraccion'); // sigue adentro: no se cuenta
    vs.registrarEntrada('EEE555', 'CARRO', 'mensualidad', { nombre: 'Ana Ruiz', cedula: '1000000005', telefono: '3000000005' });
    vs.registrarEntrada('FFF66F', 'MOTO', 'media_mensualidad', { nombre: 'Luis Mora', cedula: '1000000006', telefono: '3000000006' });

    const r = services.reportService.obtenerResumenDia();
    expect(r.parqueadero.nombre).toBe('PARKING LA PRIMERA');
    expect(r.porTiempo.vehiculos).toBe(3);
    expect(r.porTiempo.ganancias).toBe(22500);
    expect(r.porTiempo.detalle.find((d) => d.modalidad === 'fraccion')).toMatchObject({ vehiculos: 2, ganancias: 7500 });
    expect(r.porTiempo.detalle.find((d) => d.modalidad === 'dia')).toMatchObject({ vehiculos: 1, ganancias: 15000 });
    expect(r.suscripciones.vehiculos).toBe(2);
    expect(r.suscripciones.ganancias).toBe(120000 + 35000);
    expect(r.totalVehiculos).toBe(5);
    expect(r.totalGanancias).toBe(22500 + 155000);
    expect(r.vehiculosAdentro).toBe(3);
    expect(services.reportService.obtenerIngresosDia()).toBe(r.totalGanancias);
  });

  test('Crear cuenta exige la contraseña del administrador', () => {
    const datos = {
      nombre: 'Laura', apellido: 'Díaz', correo: 'laura@gmail.com', password: 'Clave123*', confirmPassword: 'Clave123*'
    };
    expect(services.userService.crearCuentaPublica(datos).exito).toBe(false);
    expect(services.userService.crearCuentaPublica({ ...datos, adminPassword: 'mala' }).exito).toBe(false);
    expect(services.userService.crearCuentaPublica({ ...datos, adminPassword: 'ADM12345$' }).exito).toBe(true);
    expect(services.userRepo.findByUsername('laura@gmail.com')).not.toBeNull();
  });

  test('CP08 / CP46: usuarios con más de 50 caracteres o HTML en el nombre se rechazan', () => {
    const base = {
      usuario: 'nuevo1', telefono: '3001112233', password: 'x1', confirmPassword: 'x1', adminPassword: 'ADM12345$'
    };
    expect(services.userService.crearUsuarioAdmin({ ...base, nombre: 'A'.repeat(51) }).exito).toBe(false);
    expect(services.userService.crearUsuarioAdmin({ ...base, nombre: '<img src=x onerror="window.__xss=1">' }).exito).toBe(false);
    const distinto = services.userService.crearUsuarioAdmin({ ...base, nombre: 'Nuevo Uno', confirmPassword: 'x2' });
    expect(distinto.mensaje).toBe('Las contraseñas no coinciden');
    expect(services.userService.crearUsuarioAdmin({ ...base, nombre: 'Kevin Angarita' }).exito).toBe(true);
  });

  test('CP43: el buscador de usuarios filtra por cualquier dato', () => {
    services.userService.crearUsuarioAdmin({
      nombre: 'Kevin Angarita', usuario: 'kangarita', telefono: '3157778899',
      password: 'x1', confirmPassword: 'x1', adminPassword: 'ADM12345$'
    });
    const buscar = (t) => services.userService.listarUsuarios(t).map((u) => u.usuario);
    expect(buscar('kevin')).toEqual(['kangarita']);
    expect(buscar('ANGARITA')).toEqual(['kangarita']);
    expect(buscar('777889')).toEqual(['kangarita']);
    expect(buscar('kangarita')).toEqual(['kangarita']);
    expect(buscar('cajero').length).toBeGreaterThan(0);
    expect(buscar('administrador')).toEqual(expect.arrayContaining(['admin']));
    expect(buscar('no-existe-xyz')).toEqual([]);
  });

  test('CP-029 / CP-030: Vaciado diario conserva clientes de mensualidad y crea respaldo', () => {
    // 1. Cliente de mensualidad + ingreso mensualidad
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
