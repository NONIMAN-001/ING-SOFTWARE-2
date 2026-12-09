function normalizarPlaca(placa) {
  if (!placa || typeof placa !== 'string') return '';
  return placa.trim().toUpperCase();
}

function validarPlaca(placa) {
  if (!placa || typeof placa !== 'string') return false;
  const norm = normalizarPlaca(placa);
  return /^[A-Z0-9]{1,10}$/.test(norm);
}

module.exports = {
  normalizarPlaca,
  validarPlaca
};
