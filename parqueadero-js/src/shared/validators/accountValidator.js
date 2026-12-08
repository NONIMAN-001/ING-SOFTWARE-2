const { MAX_ACCOUNT_FIELD_LENGTH } = require('../constants');
const { validarNombrePersona } = require('./textValidator');

const ALLOWED_EMAIL_REGEX = /^[^\s@<>"'`]+@(gmail|hotmail|outlook)\.com$/i;
const MENSAJE_LIMITE = `Límite de ${MAX_ACCOUNT_FIELD_LENGTH} caracteres alcanzado`;
const MENSAJE_NO_COINCIDEN = 'Las contraseñas no coinciden';

function validarCorreoPermitido(correo) {
  if (!correo || typeof correo !== 'string') return false;
  return ALLOWED_EMAIL_REGEX.test(correo.trim());
}

function validarLongitudCampos(campos = [], maxLength = MAX_ACCOUNT_FIELD_LENGTH) {
  return campos.every((valor) => String(valor || '').length <= maxLength);
}

function validarRegistroCuenta({ nombre, apellido, correo, password, confirmPassword }) {
  if (!validarLongitudCampos([nombre, apellido, correo, password, confirmPassword])) {
    return { ok: false, mensaje: MENSAJE_LIMITE };
  }

  const nom = String(nombre || '').trim();
  const ape = String(apellido || '').trim();
  const email = String(correo || '').trim();
  const pass = String(password || '');
  const conf = String(confirmPassword || '');

  if (!nom || !ape || !email || !pass || !conf) {
    return { ok: false, mensaje: 'Por favor complete todos los campos obligatorios.' };
  }

  // La coincidencia de contraseñas se valida antes que el resto para que el
  // usuario reciba el mensaje exacto «Las contraseñas no coinciden».
  if (pass !== conf) {
    return { ok: false, mensaje: MENSAJE_NO_COINCIDEN };
  }

  const vNombre = validarNombrePersona(nom, 'nombre');
  if (!vNombre.ok) return { ok: false, mensaje: vNombre.mensaje };
  const vApellido = validarNombrePersona(ape, 'apellido');
  if (!vApellido.ok) return { ok: false, mensaje: vApellido.mensaje };

  if (!validarCorreoPermitido(email)) {
    return {
      ok: false,
      mensaje: 'Solo se permiten correos terminados en @gmail.com, @hotmail.com o @outlook.com.'
    };
  }

  return { ok: true };
}

module.exports = {
  ALLOWED_EMAIL_REGEX,
  MENSAJE_LIMITE,
  MENSAJE_NO_COINCIDEN,
  validarCorreoPermitido,
  validarLongitudCampos,
  validarRegistroCuenta
};
