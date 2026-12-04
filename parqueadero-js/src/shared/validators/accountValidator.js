const { MAX_ACCOUNT_FIELD_LENGTH } = require('../constants');

const ALLOWED_EMAIL_REGEX = /^[^\s@]+@(gmail|hotmail|outlook)\.com$/i;

function validarCorreoPermitido(correo) {
  if (!correo || typeof correo !== 'string') return false;
  return ALLOWED_EMAIL_REGEX.test(correo.trim());
}

function validarLongitudCampos(campos = [], maxLength = MAX_ACCOUNT_FIELD_LENGTH) {
  return campos.every((valor) => String(valor || '').length <= maxLength);
}

function validarRegistroCuenta({ nombre, apellido, correo, password, confirmPassword }) {
  if (!validarLongitudCampos([nombre, apellido, correo, password, confirmPassword])) {
    return { ok: false, mensaje: 'Límite de caracteres alcanzado' };
  }

  const nom = String(nombre || '').trim();
  const ape = String(apellido || '').trim();
  const email = String(correo || '').trim();
  const pass = String(password || '');
  const conf = String(confirmPassword || '');

  if (!nom || !ape || !email || !pass || !conf) {
    return { ok: false, mensaje: 'Por favor complete todos los campos obligatorios.' };
  }

  if (!validarCorreoPermitido(email)) {
    return {
      ok: false,
      mensaje: 'Solo se permiten correos terminados en @gmail.com, @hotmail.com o @outlook.com.'
    };
  }

  if (pass !== conf) {
    return { ok: false, mensaje: 'Las contraseñas no coinciden' };
  }

  return { ok: true };
}

module.exports = {
  ALLOWED_EMAIL_REGEX,
  validarCorreoPermitido,
  validarLongitudCampos,
  validarRegistroCuenta
};
