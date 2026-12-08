const { ROLES, MAX_LOGIN_ATTEMPTS, LOGIN_LOCKOUT_MS } = require('../../shared/constants');
const { hashSha256, verifyPasswordHash } = require('../../shared/utils/hashUtils');

class AuthService {
  constructor(userRepo, configRepo, { maxIntentos = MAX_LOGIN_ATTEMPTS, bloqueoMs = LOGIN_LOCKOUT_MS, now = () => Date.now() } = {}) {
    this.userRepo = userRepo;
    this.configRepo = configRepo;
    this.maxIntentos = maxIntentos;
    this.bloqueoMs = bloqueoMs;
    this.now = now;
    this.intentosFallidos = 0;
    this.bloqueadoHasta = 0;
  }

  estadoBloqueo() {
    const restanteMs = Math.max(0, this.bloqueadoHasta - this.now());
    return { bloqueado: restanteMs > 0, restanteMs, bloqueadoHasta: this.bloqueadoHasta };
  }

  _registrarFallo(mensaje) {
    this.intentosFallidos += 1;
    // Al 5.º intento fallido consecutivo se bloquea el inicio de sesión 30 segundos.
    if (this.intentosFallidos >= this.maxIntentos) {
      this.intentosFallidos = 0;
      this.bloqueadoHasta = this.now() + this.bloqueoMs;
      return {
        ok: false,
        bloqueado: true,
        restanteMs: this.bloqueoMs,
        bloqueadoHasta: this.bloqueadoHasta,
        mensaje: `Superó el límite de ${this.maxIntentos} intentos fallidos. Inicio de sesión bloqueado durante ${Math.round(this.bloqueoMs / 1000)} segundos.`
      };
    }
    return {
      ok: false,
      bloqueado: false,
      intentosRestantes: this.maxIntentos - this.intentosFallidos,
      mensaje: `${mensaje} Intentos restantes: ${this.maxIntentos - this.intentosFallidos}.`
    };
  }

  validarCredenciales(usuario, clave) {
    const bloqueo = this.estadoBloqueo();
    if (bloqueo.bloqueado) {
      return {
        ok: false,
        bloqueado: true,
        restanteMs: bloqueo.restanteMs,
        bloqueadoHasta: bloqueo.bloqueadoHasta,
        mensaje: `Inicio de sesión bloqueado. Intente de nuevo en ${Math.ceil(bloqueo.restanteMs / 1000)} segundos.`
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

    this.intentosFallidos = 0;
    const rolNorm = (usuarioEncontrado.rol || ROLES.CAJERO).toLowerCase();
    const rolFormateado = (rolNorm === ROLES.ADMIN || rolNorm === 'admin') ? 'Administrador' : 'Cajero';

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
      passwordAdminHash: hashSha256(String(nuevaPasswordAdmin).trim())
    });
    return ok
      ? { exito: true, mensaje: 'Contraseña de administrador renovada correctamente.' }
      : { exito: false, mensaje: 'Error al guardar la nueva contraseña.' };
  }
}

module.exports = { AuthService };
