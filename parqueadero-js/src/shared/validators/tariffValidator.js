function validarTarifa(valor) {
  if (valor === undefined || valor === null || valor === '') return false;
  if (typeof valor === 'boolean' || Array.isArray(valor)) return false;
  const num = Number(valor);
  if (!Number.isFinite(num)) return false;
  if (!Number.isInteger(num)) return false;
  if (num <= 0) return false;
  return true;
}

module.exports = {
  validarTarifa
};
