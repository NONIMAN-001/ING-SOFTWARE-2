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

  test('CP03 / DEF-006: al 5.º intento fallido bloquea el inicio de sesión 30 segundos', () => {
    let reloj = 1000000;
    const authBloqueo = new AuthService(mockUserRepo, mockConfigRepo, { now: () => reloj });

    for (let i = 1; i <= 4; i++) {
      const r = authBloqueo.validarCredenciales('cajero_test', 'clave_erronea');
      expect(r.ok).toBe(false);
      expect(r.bloqueado).toBe(false);
    }
    const quinto = authBloqueo.validarCredenciales('cajero_test', 'clave_erronea');
    expect(quinto.bloqueado).toBe(true);
    expect(quinto.restanteMs).toBe(30000);

    // Durante el bloqueo ni siquiera la clave correcta entra.
    reloj += 29000;
    expect(authBloqueo.validarCredenciales('cajero_test', 'Caj@2026test').bloqueado).toBe(true);

    reloj += 1001;
    expect(authBloqueo.validarCredenciales('cajero_test', 'Caj@2026test').ok).toBe(true);
  });

  test('CP04: los campos vacíos no cuentan como intento fallido', () => {
    const authVacio = new AuthService(mockUserRepo, mockConfigRepo);
    for (let i = 0; i < 6; i++) {
      expect(authVacio.validarCredenciales('', '').bloqueado).toBeUndefined();
    }
  });

  test('CP45: el hash almacenado no sirve como contraseña', () => {
    const authHash = new AuthService(mockUserRepo, mockConfigRepo);
    expect(authHash.validarCredenciales('cajero_test', hashSha256('Caj@2026test')).ok).toBe(false);
  });

  test('Control de acceso RBAC por rol', () => {
    expect(auth.puedeAcceder('cajero', 'registrar')).toBe(true);
    expect(auth.puedeAcceder('cajero', 'tarifas')).toBe(false);
    expect(auth.puedeAcceder('administrador', 'tarifas')).toBe(true);

    expect(auth.renovarPasswordAdmin('1092530175kj$', 'NuevaAdmin2026').exito).toBe(true);
    expect(auth.verificarPasswordAdmin('NuevaAdmin2026')).toBe(true);
  });
});
