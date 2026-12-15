const { ROLES, MAX_LOGIN_ATTEMPTS, LOGIN_LOCKOUT_MS } = require('../../shared/constants');
const { hashPassword, verifyPasswordHash } = require('../../shared/utils/hashUtils');

class AuthService {
  constructor(userRepo, configRepo, { maxIntentos = MAX_LOGIN_ATTEMPTS, bloqueoMs = LOGIN_LOCKOUT_MS, now = () => Date.now() } = {}) {
    this.userRepo = userRepo;
    this.configRepo = configRepo;
    this.maxIntentos = maxIntentos;
    this.bloqueoMs = bloqueoMs;
    this.now = now;
    this.sesionActiva = null;
  }

  obtenerSesionActiva() {
    return this.sesionActiva;
  }

  cerrarSesion() {
    this.sesionActiva = null;
    return { ok: true };
  }

  // El estado de bloqueo se guarda en la configuración cifrada para que sobreviva
  // a reinicios de la aplicación.
  obtenerEstadoBloqueoLogin() {
    const config = this.configRepo.getConfig();
    const state = (config && config.loginLockout) || { attempts: 0, lockedUntil: null };
    const ahora = this.now();
    if (state.lockedUntil && ahora < Number(state.lockedUntil)) {
      const restanteMs = Number(state.lockedUntil) - ahora;
      return {
        bloqueado: true,
        lockedUntil: Number(state.lockedUntil),
        bloqueadoHasta: Number(state.lockedUntil),
        restanteMs,
        restanteSegundos: Math.ceil(restanteMs / 1000),
        intentos: Number(state.attempts) || this.maxIntentos
      };
    }
    if (state.lockedUntil && ahora >= Number(state.lockedUntil)) {
      this.configRepo.updateConfig({ loginLockout: { attempts: 0, lockedUntil: null } });
      state.attempts = 0;
    }
    return {
      bloqueado: false,
      lockedUntil: null,
      bloqueadoHasta: 0,
      restanteMs: 0,
      restanteSegundos: 0,
      intentos: Number(state.attempts) || 0
    };
  }

  estadoBloqueo() {
    const { bloqueado, restanteMs, bloqueadoHasta } = this.obtenerEstadoBloqueoLogin();
    return { bloqueado, restanteMs, bloqueadoHasta };
  }

  _registrarFallo(mensaje) {
    const estadoActual = this.obtenerEstadoBloqueoLogin();
    const nuevosIntentos = (estadoActual.intentos || 0) + 1;

    // Al alcanzar el máximo de intentos fallidos consecutivos se bloquea el inicio de sesión.
    if (nuevosIntentos >= this.maxIntentos) {
      const lockedUntil = this.now() + this.bloqueoMs;
      this.configRepo.updateConfig({
        loginLockout: { attempts: nuevosIntentos, lockedUntil }
      });
      return {
        ok: false,
        bloqueado: true,
        lockedUntil,
        bloqueadoHasta: lockedUntil,
        restanteMs: this.bloqueoMs,
        restanteSegundos: Math.ceil(this.bloqueoMs / 1000),
        mensaje: `Superó el límite de ${this.maxIntentos} intentos fallidos. Inicio de sesión bloqueado durante ${Math.round(this.bloqueoMs / 1000)} segundos.`
      };
    }

    this.configRepo.updateConfig({
      loginLockout: { attempts: nuevosIntentos, lockedUntil: null }
    });
    const intentosRestantes = this.maxIntentos - nuevosIntentos;
    return {
      ok: false,
      bloqueado: false,
      intentosRestantes,
      mensaje: `${mensaje} Intentos restantes: ${intentosRestantes}.`
    };
  }

  _reiniciarIntentosLogin() {
    this.configRepo.updateConfig({
      loginLockout: { attempts: 0, lockedUntil: null }
    });
  }

  validarCredenciales(usuario, clave) {
    const bloqueo = this.obtenerEstadoBloqueoLogin();
    if (bloqueo.bloqueado) {
      return {
        ok: false,
        bloqueado: true,
        lockedUntil: bloqueo.lockedUntil,
        bloqueadoHasta: bloqueo.bloqueadoHasta,
        restanteMs: bloqueo.restanteMs,
        restanteSegundos: bloqueo.restanteSegundos,
        mensaje: `Inicio de sesión bloqueado. Intente de nuevo en ${bloqueo.restanteSegundos} segundos.`
      };
    }

    if (!usuario || !clave || String(usuario).trim() === '' || String(clave).trim() === '') {
      return { ok: false, mensaje: 'Campos de usuario y contraseña obligatorios.' };
    }

    const usuarioEncontrado = this.userRepo.findByUsername(usuario);
    if (!usuarioEncontrado) {
      return this._registrarFallo('Usuario o contraseña incorrectos.');
    }

    const hashAlmacenado = usuarioEncontrado.clave || '';
    const esValida = verifyPasswordHash(String(clave), hashAlmacenado);

    if (!esValida) {
      return this._registrarFallo('Usuario o contraseña incorrectos.');
    }

    // Actualización transparente de SHA-256 legacy -> scrypt$ con sal
    if (!String(hashAlmacenado).startsWith('scrypt$') && typeof this.userRepo.update === 'function') {
      this.userRepo.update(usuarioEncontrado.usuario, { clave: hashPassword(String(clave)) });
    }

    this._reiniciarIntentosLogin();

    const rolNorm = (usuarioEncontrado.rol || ROLES.CAJERO).toLowerCase();
    const rolFormateado = (rolNorm === ROLES.ADMIN || rolNorm === 'admin') ? 'Administrador' : 'Cajero';

    this.sesionActiva = {
      usuario: usuarioEncontrado.usuario,
      nombre: usuarioEncontrado.nombre || usuarioEncontrado.usuario,
      rol: rolFormateado
    };

    return {
      ok: true,
      rol: rolFormateado,
      usuario: usuarioEncontrado.usuario,
      nombre: usuarioEncontrado.nombre || usuarioEncontrado.usuario
    };
  }

  puedeAcceder(rol, recurso) {
    if (!rol || !recurso) return false;
    const rolNorm = String(rol).toLowerCase();
    const recursoNorm = String(recurso).toLowerCase();

    if (rolNorm === ROLES.ADMIN || rolNorm === 'admin') return true;

    const permitidosCajero = ['registrar', 'cobrar', 'menu', 'inicio', 'tickets', 'consultar_placa'];
    const restringidosAdmin = ['tarifas', 'usuarios', 'vaciado', 'configuracion', 'historial_completo', 'reportes_completos'];

    if (restringidosAdmin.includes(recursoNorm)) return false;
    return permitidosCajero.includes(recursoNorm);
  }

  verificarPasswordAdmin(passIngresada) {
    if (!passIngresada) return false;
    const config = this.configRepo.getConfig();
    const adminHash = config.passwordAdminHash;
    const devHash = config.passwordProgramadorHash;
    return verifyPasswordHash(passIngresada, adminHash) || verifyPasswordHash(passIngresada, devHash);
  }

  verificarPasswordProgramador(claveIngresada) {
    if (!claveIngresada) return false;
    const config = this.configRepo.getConfig();
    return verifyPasswordHash(claveIngresada, config.passwordProgramadorHash);
  }

  renovarPasswordAdmin(claveProgramador, nuevaPasswordAdmin) {
    if (!this.verificarPasswordProgramador(claveProgramador)) {
      return { exito: false, mensaje: 'Contraseña de desarrollador incorrecta.' };
    }
    if (!nuevaPasswordAdmin || String(nuevaPasswordAdmin).trim().length < 4) {
      return { exito: false, mensaje: 'La nueva contraseña debe tener al menos 4 caracteres.' };
    }
    const ok = this.configRepo.updateConfig({
      passwordAdminHash: hashPassword(String(nuevaPasswordAdmin).trim())
    });
    return ok
      ? { exito: true, mensaje: 'Contraseña de administrador renovada correctamente.' }
      : { exito: false, mensaje: 'Error al guardar la nueva contraseña.' };
  }
}

module.exports = { AuthService };
