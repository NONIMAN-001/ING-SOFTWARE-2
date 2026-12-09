const path = require('path');

const ALLOWED_PAGES_DIR = path.resolve(__dirname, '../../renderer/pages').toLowerCase();

function isTrustedIpcSender(event) {
  try {
    if (!event || !event.sender || !event.senderFrame || !event.senderFrame.url) return false;
    // Rechazar iframes o subframes: solo aceptar el frame principal
    if (event.sender.mainFrame && event.senderFrame !== event.sender.mainFrame) {
      return false;
    }
    const parsed = new URL(event.senderFrame.url);
    if (parsed.protocol !== 'file:') return false;
    const targetPath = path
      .resolve(decodeURIComponent(parsed.pathname.replace(/^\/([a-zA-Z]:)/, '$1')))
      .toLowerCase();
    return targetPath.startsWith(ALLOWED_PAGES_DIR);
  } catch (e) {
    return false;
  }
}

function isAuthorizedSession(authService, requiredResource = null) {
  if (!authService || typeof authService.obtenerSesionActiva !== 'function') {
    return { ok: false, mensaje: 'Servicio de autenticación no disponible.' };
  }
  const sesion = authService.obtenerSesionActiva();
  if (!sesion || !sesion.usuario) {
    return { ok: false, mensaje: 'Sesión no iniciada o expirada.' };
  }
  if (requiredResource && typeof authService.puedeAcceder === 'function') {
    if (!authService.puedeAcceder(sesion.rol, requiredResource)) {
      return { ok: false, mensaje: 'Acceso denegado: permisos insuficientes.' };
    }
  }
  return { ok: true, sesion };
}

module.exports = { isTrustedIpcSender, isAuthorizedSession };
