function normalizarPlaca(placa) {
  if (!placa || typeof placa !== 'string') return '';
  return placa.trim().toUpperCase().replace(/[\s-]/g, '');
}

function validarPlaca(placa) {
  const norm = normalizarPlaca(placa);
  if (!norm || norm.length < 5 || norm.length > 7) return false;
  const regex = /^[A-Z]{3}[0-9]{3}$|^[A-Z]{3}[0-9]{2}[A-Z]$|^[A-Z0-9]{5,7}$/;
  return regex.test(norm);
}

module.exports = {
  normalizarPlaca,
  validarPlaca
};
