const { ROLES, MAX_LOGIN_ATTEMPTS, LOGIN_LOCKOUT_MS } = require('../../shared/constants');
const { hashPassword, verifyPasswordHash } = require('../../shared/utils/hashUtils');

class AuthService {
  constructor(userRepo, configRepo) {
    this.userRepo = userRepo;
    this.configRepo = configRepo;
    this.sesionActiva = null;
  }

  obtenerSesionActiva() {
    return this.sesionActiva;
  }

  cerrarSesion() {
    this.sesionActiva = null;
    return { ok: true };
  }

  obtenerEstadoBloqueoLogin() {
    const config = this.configRepo.getConfig();
    const state = (config && config.loginLockout) || { attempts: 0, lockedUntil: null };
    const ahora = Date.now();
    if (state.lockedUntil && ahora < Number(state.lockedUntil)) {
      return {
        bloqueado: true,
        lockedUntil: Number(state.lockedUntil),
        restanteSegundos: Math.ceil((Number(state.lockedUntil) - ahora) / 1000),
        intentos: Number(state.attempts) || MAX_LOGIN_ATTEMPTS
      };
    }
    if (state.lockedUntil && ahora >= Number(state.lockedUntil)) {
      this.configRepo.updateConfig({ loginLockout: { attempts: 0, lockedUntil: null } });
    }
    return {
      bloqueado: false,
      lockedUntil: null,
      restanteSegundos: 0,
      intentos: Number(state.attempts) || 0
    };
  }

  _registrarIntentoFallido() {
    const estadoActual = this.obtenerEstadoBloqueoLogin();
    const nuevosIntentos = (estadoActual.intentos || 0) + 1;

    if (nuevosIntentos >= MAX_LOGIN_ATTEMPTS) {
      const lockedUntil = Date.now() + LOGIN_LOCKOUT_MS;
      this.configRepo.updateConfig({
        loginLockout: { attempts: nuevosIntentos, lockedUntil }
      });
      return {
        bloqueado: true,
        lockedUntil,
        restanteSegundos: Math.ceil(LOGIN_LOCKOUT_MS / 1000),
        intentos: nuevosIntentos
      };
    }

    this.configRepo.updateConfig({
      loginLockout: { attempts: nuevosIntentos, lockedUntil: null }
    });
    return {
      bloqueado: false,
      lockedUntil: null,
      restanteSegundos: 0,
      intentos: nuevosIntentos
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
        restanteSegundos: bloqueo.restanteSegundos,
        mensaje: `Se ha alcanzado el límite de intentos. Intente nuevamente en ${bloqueo.restanteSegundos} segundos.`
      };
    }

    if (!usuario || !clave || String(usuario).trim() === '' || String(clave).trim() === '') {
      return { ok: false, mensaje: 'Campos de usuario y contraseña obligatorios.' };
    }

    const usuarioEncontrado = this.userRepo.findByUsername(usuario);
    if (!usuarioEncontrado) {
      const estadoFallo = this._registrarIntentoFallido();
      return {
        ok: false,
        ...estadoFallo,
        mensaje: estadoFallo.bloqueado
          ? `Se ha alcanzado el límite de intentos. Formulario bloqueado por ${estadoFallo.restanteSegundos} segundos.`
          : 'Usuario inexistente.'
      };
    }

    const hashAlmacenado = usuarioEncontrado.clave || '';
    const esValida = verifyPasswordHash(String(clave), hashAlmacenado);

    if (!esValida) {
      const estadoFallo = this._registrarIntentoFallido();
      return {
        ok: false,
        ...estadoFallo,
        mensaje: estadoFallo.bloqueado
          ? `Se ha alcanzado el límite de intentos. Formulario bloqueado por ${estadoFallo.restanteSegundos} segundos.`
          : 'Contraseña incorrecta.'
      };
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
