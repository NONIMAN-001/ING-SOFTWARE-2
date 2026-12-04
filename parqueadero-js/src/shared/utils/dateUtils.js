function calcularDiferenciaMinutos(fechaInicio, fechaFin) {
  const inicio = new Date(fechaInicio);
  const fin = new Date(fechaFin);
  const diffMs = Math.max(0, fin.getTime() - inicio.getTime());
  return Math.floor(diffMs / 60000);
}

function formatearPermanencia(minutos) {
  const mins = Math.max(0, Math.floor(Number(minutos) || 0));
  const horas = Math.floor(mins / 60);
  const resto = mins % 60;
  return `${horas}h ${resto}m`;
}

function formatearFechaCorta(fechaStr, locale = 'es-CO') {
  if (!fechaStr) return '---';
  const d = new Date(fechaStr);
  if (isNaN(d.getTime())) return String(fechaStr);
  return d.toLocaleDateString(locale);
}

function formatearHora(fechaStr, locale = 'es-CO') {
  if (!fechaStr) return '--:--';
  const d = new Date(fechaStr);
  if (isNaN(d.getTime())) return String(fechaStr);
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: true });
}

module.exports = {
  calcularDiferenciaMinutos,
  formatearPermanencia,
  formatearFechaCorta,
  formatearHora
};
