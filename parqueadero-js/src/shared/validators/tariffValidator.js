const {
  MAX_TARIFF_VALUE,
  MIN_TOLERANCE_MINUTES,
  MAX_TOLERANCE_MINUTES
} = require('../constants');

// Una tarifa válida es un número entero positivo (pesos sin decimales), sin texto,
// sin signo, sin notación científica y no mayor a MAX_TARIFF_VALUE.
function validarTarifa(valor) {
  if (valor === undefined || valor === null || typeof valor === 'boolean') return false;
  if (typeof valor === 'number') {
    return Number.isInteger(valor) && valor > 0 && valor <= MAX_TARIFF_VALUE;
  }
  if (typeof valor !== 'string') return false;
  const texto = valor.trim();
  if (!/^\d+$/.test(texto)) return false;
  const num = Number(texto);
  return Number.isInteger(num) && num > 0 && num <= MAX_TARIFF_VALUE;
}

function validarTolerancia(valor) {
  if (valor === undefined || valor === null || typeof valor === 'boolean') return false;
  let num;
  if (typeof valor === 'number') {
    num = valor;
  } else if (typeof valor === 'string' && /^\d+$/.test(valor.trim())) {
    num = Number(valor.trim());
  } else {
    return false;
  }
  return Number.isInteger(num) && num >= MIN_TOLERANCE_MINUTES && num <= MAX_TOLERANCE_MINUTES;
}

module.exports = {
  validarTarifa,
  validarTolerancia
};
