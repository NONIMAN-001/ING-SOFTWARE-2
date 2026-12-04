function validarTarifa(valor) {
  if (valor === undefined || valor === null || valor === '') return false;
  const num = Number(valor);
  if (Number.isNaN(num)) return false;
  if (num <= 0) return false;
  return true;
}

module.exports = {
  validarTarifa
};
