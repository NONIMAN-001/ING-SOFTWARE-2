const { ROLES } = require('../../shared/constants');
const { hashSha256, verifyPasswordHash } = require('../../shared/utils/hashUtils');

class AuthService {
  constructor(userRepo, configRepo) {
    this.userRepo = userRepo;
    this.configRepo = configRepo;
  }

  validarCredenciales(usuario, clave) {
    if (!usuario || !clave || String(usuario).trim() === '' || String(clave).trim() === '') {
      return { ok: false, mensaje: 'Campos de usuario y contraseña obligatorios.' };
    }

    const usuarioEncontrado = this.userRepo.findByUsername(usuario);
    if (!usuarioEncontrado) {
      return { ok: false, mensaje: 'Usuario inexistente.' };
    }

    const hashAlmacenado = usuarioEncontrado.clave || '';
    const esValida = verifyPasswordHash(String(clave), hashAlmacenado) ||
      (usuarioEncontrado.password && usuarioEncontrado.password === String(clave));

    if (!esValida) {
      return { ok: false, mensaje: 'Contraseña incorrecta.' };
    }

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
