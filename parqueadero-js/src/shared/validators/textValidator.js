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
  contieneHtmlOCodigo,
  validarTextoSeguro,
  escaparHtml
};
