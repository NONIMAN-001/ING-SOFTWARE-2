// Formatos de placa colombianos:
//  - Carro: 3 letras + 3 números (ABC123).
//  - Moto:  3 letras + 2 números + 1 letra (ABC12D) o 3 letras + 3 números.
// Toda placa debe empezar con 3 letras seguidas de números; se rechazan placas
// solo numéricas («123456»), cortas («AB123») o con caracteres especiales.
const PLACA_CARRO_REGEX = /^[A-Z]{3}[0-9]{3}$/;
const PLACA_MOTO_REGEX = /^[A-Z]{3}[0-9]{2}[A-Z]$/;

function normalizarPlaca(placa) {
  if (!placa || typeof placa !== 'string') return '';
  return placa.trim().toUpperCase().replace(/[\s-]/g, '');
}

function validarPlaca(placa, tipoVehiculo = null) {
  const norm = normalizarPlaca(placa);
  if (!norm) return false;
  if (PLACA_CARRO_REGEX.test(norm)) return true;
  const tipo = tipoVehiculo ? String(tipoVehiculo).toUpperCase() : null;
  if (tipo === 'CARRO') return false;
  return PLACA_MOTO_REGEX.test(norm);
}

function mensajePlacaInvalida(tipoVehiculo = null) {
  const tipo = tipoVehiculo ? String(tipoVehiculo).toUpperCase() : null;
  if (tipo === 'MOTO') {
    return 'Placa inválida. Use 3 letras y 3 números (ABC123) o el formato de moto ABC12D.';
  }
  return 'Placa inválida. Debe tener 3 letras seguidas de 3 números (ej. ABC123).';
}

module.exports = {
  PLACA_CARRO_REGEX,
  PLACA_MOTO_REGEX,
  normalizarPlaca,
  validarPlaca,
  mensajePlacaInvalida
};
