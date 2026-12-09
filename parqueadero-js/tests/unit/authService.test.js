const { AuthService } = require('../../src/modules/auth/authService');
const { UserService } = require('../../src/modules/usuarios/userService');
const { hashSha256 } = require('../../src/shared/utils/hashUtils');

describe('AuthService y UserService - Bloqueo, RBAC, DF-02 y D-07 v2.0', () => {
  let users;
  let config;
  let mockUserRepo;
  let mockConfigRepo;
  let auth;
  let userService;

  beforeEach(() => {
    users = [
      { usuario: 'admin_test', clave: hashSha256('Adm@2026test'), rol: 'administrador', nombre: 'Admin', cedula: '111', telefono: '3001112233' },
      { usuario: 'cajero_test', clave: hashSha256('Caj@2026test'), rol: 'cajero', nombre: 'Carlos Cajero', cedula: '222', telefono: '3119998877' }
    ];
    config = {
      passwordAdminHash: hashSha256('ADM12345$'),
      passwordProgramadorHash: hashSha256('1092530175kj$'),
      loginLockout: { attempts: 0, lockedUntil: null }
    };
    mockUserRepo = {
      findAll: () => users,
      findByUsername: (u) => users.find((x) => x.usuario.toLowerCase() === String(u).trim().toLowerCase()) || null,
      create: (u) => { users.push(u); return true; }
    };
    mockConfigRepo = {
      getConfig: () => config,
      updateConfig: (partial) => { config = { ...config, ...partial }; return true; }
    };
    auth = new AuthService(mockUserRepo, mockConfigRepo);
    userService = new UserService(mockUserRepo, auth);
  });

  test('D-01: Bloquea exactamente al 5to intento fallido por 30s y reinicia al iniciar sesión con éxito', () => {
    for (let i = 1; i <= 4; i++) {
      const res = auth.validarCredenciales('cajero_test', 'mal');
      expect(res.ok).toBe(false);
      expect(res.bloqueado).toBe(false);
    }

    const res5 = auth.validarCredenciales('cajero_test', 'mal');
    expect(res5.ok).toBe(false);
    expect(res5.bloqueado).toBe(true);
    expect(res5.restanteSegundos).toBeGreaterThan(0);

    // Intento adicional durante el bloqueo sigue bloqueado incluso con clave correcta
    const duringLock = auth.validarCredenciales('cajero_test', 'Caj@2026test');
    expect(duringLock.ok).toBe(false);
    expect(duringLock.bloqueado).toBe(true);

    // Simular expiración de 30s y login exitoso reinicia el contador
    config.loginLockout.lockedUntil = Date.now() - 1000;
    const afterLock = auth.validarCredenciales('cajero_test', 'Caj@2026test');
    expect(afterLock.ok).toBe(true);
    expect(config.loginLockout.attempts).toBe(0);
  });

  test('DF-02: crearCuentaPublica exige contraseña del administrador válida', () => {
    const base = {
      nombre: 'Laura',
      apellido: 'Gomez',
      correo: 'laura@gmail.com',
      password: '123',
      confirmPassword: '123'
    };

    expect(userService.crearCuentaPublica({ ...base, adminPassword: '' }).exito).toBe(false);
    expect(userService.crearCuentaPublica({ ...base, adminPassword: 'wrong' }).exito).toBe(false);
    expect(userService.crearCuentaPublica({ ...base, adminPassword: 'ADM12345$' }).exito).toBe(true);
  });

  test('D-07: listarUsuarios filtra por nombre, usuario, cédula, teléfono y rol', () => {
    expect(userService.listarUsuarios('').length).toBe(2);
    expect(userService.listarUsuarios('  carlos ').length).toBe(1);
    expect(userService.listarUsuarios('222').length).toBe(1);
    expect(userService.listarUsuarios('311999').length).toBe(1);
    expect(userService.listarUsuarios('ADMINISTRADOR').length).toBe(1);
  });

  test('Control de acceso RBAC por rol y renovación de clave', () => {
    expect(auth.puedeAcceder('cajero', 'registrar')).toBe(true);
    expect(auth.puedeAcceder('cajero', 'tarifas')).toBe(false);
    expect(auth.puedeAcceder('administrador', 'tarifas')).toBe(true);

    expect(auth.renovarPasswordAdmin('1092530175kj$', 'NuevaAdmin2026').exito).toBe(true);
    expect(auth.verificarPasswordAdmin('NuevaAdmin2026')).toBe(true);
  });
});
