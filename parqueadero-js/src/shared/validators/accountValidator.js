const { MAX_PERSONAL_FIELD_LENGTH } = require('../constants');
const { validarTextoSeguro } = require('./textValidator');

const ALLOWED_EMAIL_REGEX = /^[^\s@]+@(gmail|hotmail|outlook)\.com$/i;

function validarCorreoPermitido(correo) {
  if (!correo || typeof correo !== 'string') return false;
  return ALLOWED_EMAIL_REGEX.test(correo.trim());
}

function validarLongitudCampos(campos = [], maxLength = MAX_PERSONAL_FIELD_LENGTH) {
  return campos.every((valor) => String(valor || '').trim().length <= maxLength);
}

function validarConfirmacionContrasenas(password, confirmPassword) {
  const pass = String(password || '');
  const conf = String(confirmPassword || '');

  if (!pass && !conf) {
    return { ok: false, mensaje: 'La contraseña es obligatoria.' };
  }
  if (!pass) {
    return { ok: false, mensaje: 'Debe ingresar una contraseña.' };
  }
  if (!conf) {
    return { ok: false, mensaje: 'Debe confirmar la contraseña.' };
  }
  if (pass !== conf) {
    return { ok: false, mensaje: 'Las contraseñas no coinciden' };
  }
  return { ok: true };
}

function validarRegistroCuenta({ nombre, apellido, correo, password, confirmPassword }) {
  const nom = String(nombre || '').trim();
  const ape = String(apellido || '').trim();
  const email = String(correo || '').trim();

  if (!nom || !ape || !email) {
    return { ok: false, mensaje: 'Por favor complete todos los campos obligatorios.' };
  }

  for (const [label, val] of [['El nombre', nom], ['El apellido', ape], ['El correo', email]]) {
    const seguro = validarTextoSeguro(val, label);
    if (!seguro.ok) return seguro;
    if (val.length > MAX_PERSONAL_FIELD_LENGTH) {
      return {
        ok: false,
        mensaje: `${label} no puede superar los ${MAX_PERSONAL_FIELD_LENGTH} caracteres.`
      };
    }
  }

  if (!validarCorreoPermitido(email)) {
    return {
      ok: false,
      mensaje: 'Solo se permiten correos terminados en @gmail.com, @hotmail.com o @outlook.com.'
    };
  }

  return validarConfirmacionContrasenas(password, confirmPassword);
}

module.exports = {
  ALLOWED_EMAIL_REGEX,
  validarCorreoPermitido,
  validarLongitudCampos,
  validarConfirmacionContrasenas,
  validarRegistroCuenta
};
