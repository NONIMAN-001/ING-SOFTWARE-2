const { MAX_ACCOUNT_FIELD_LENGTH, MAX_PHONE_LENGTH } = require('../constants');

// Nombres de personas: letras (con tildes y ñ), espacios, apóstrofo, punto y guion.
// Se rechaza cualquier etiqueta HTML o código (p. ej. <script>alert('x')</script>).
const NOMBRE_REGEX = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]*$/;
const SOLO_DIGITOS_REGEX = /^\d+$/;
const CARACTERES_PELIGROSOS_REGEX = /[<>"`]/;

function excedeLongitud(valor, max = MAX_ACCOUNT_FIELD_LENGTH) {
  return String(valor === undefined || valor === null ? '' : valor).length > max;
}

function validarNombrePersona(nombre, etiqueta = 'nombre') {
  const texto = String(nombre === undefined || nombre === null ? '' : nombre).trim();
  if (!texto) {
    return { ok: false, mensaje: `El ${etiqueta} es obligatorio.` };
  }
  if (texto.length > MAX_ACCOUNT_FIELD_LENGTH) {
    return { ok: false, mensaje: `El ${etiqueta} supera el máximo de ${MAX_ACCOUNT_FIELD_LENGTH} caracteres.` };
  }
  if (!NOMBRE_REGEX.test(texto)) {
    return {
      ok: false,
      mensaje: `El ${etiqueta} contiene caracteres no permitidos. Use solo letras, espacios, puntos, guiones o apóstrofos.`
    };
  }
  return { ok: true, valor: texto.replace(/\s+/g, ' ') };
}

function validarTelefono(telefono, { obligatorio = true } = {}) {
  const texto = String(telefono === undefined || telefono === null ? '' : telefono).trim();
  if (!texto) {
    return obligatorio
      ? { ok: false, mensaje: 'El teléfono es obligatorio.' }
      : { ok: true, valor: '' };
  }
  if (!SOLO_DIGITOS_REGEX.test(texto)) {
    return { ok: false, mensaje: 'El teléfono debe contener únicamente números.' };
  }
  if (texto.length < 7 || texto.length > MAX_PHONE_LENGTH) {
    return { ok: false, mensaje: `El teléfono debe tener entre 7 y ${MAX_PHONE_LENGTH} dígitos.` };
  }
  return { ok: true, valor: texto };
}

function validarCedula(cedula) {
  const texto = String(cedula === undefined || cedula === null ? '' : cedula).trim();
  if (!texto) return { ok: false, mensaje: 'La cédula es obligatoria.' };
  if (!SOLO_DIGITOS_REGEX.test(texto) || texto.length < 5 || texto.length > 15) {
    return { ok: false, mensaje: 'La cédula debe contener entre 5 y 15 dígitos, sin puntos ni letras.' };
  }
  return { ok: true, valor: texto };
}

// Usuario / correo de acceso: sin espacios ni caracteres usados en HTML.
function validarIdentificadorUsuario(usuario) {
  const texto = String(usuario === undefined || usuario === null ? '' : usuario).trim();
  if (!texto) return { ok: false, mensaje: 'El usuario es obligatorio.' };
  if (texto.length > MAX_ACCOUNT_FIELD_LENGTH) {
    return { ok: false, mensaje: `El usuario supera el máximo de ${MAX_ACCOUNT_FIELD_LENGTH} caracteres.` };
  }
  if (/\s/.test(texto) || CARACTERES_PELIGROSOS_REGEX.test(texto) || texto.includes("'")) {
    return { ok: false, mensaje: 'El usuario no puede contener espacios ni los caracteres < > " \' `.' };
  }
  return { ok: true, valor: texto };
}

const HTML_OR_SCRIPT_REGEX = /<[^>]*>|[<>]|javascript\s*:|on\w+\s*=/i;

function contieneHtmlOCodigo(texto) {
  if (texto === null || texto === undefined) return false;
  return HTML_OR_SCRIPT_REGEX.test(String(texto));
}

function validarTextoSeguro(texto, nombreCampo = 'El campo') {
  if (contieneHtmlOCodigo(texto)) {
    return {
      ok: false,
      mensaje: `${nombreCampo} no puede contener etiquetas HTML ni código ejecutable.`
    };
  }
  return { ok: true };
}

function escaparHtml(texto) {
  if (texto === null || texto === undefined) return '';
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = {
  NOMBRE_REGEX,
  excedeLongitud,
  validarNombrePersona,
  validarTelefono,
  validarCedula,
  validarIdentificadorUsuario,
  contieneHtmlOCodigo,
  validarTextoSeguro,
  escaparHtml
};
