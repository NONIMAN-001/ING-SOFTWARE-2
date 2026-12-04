(function () {
  window.iniciarReloj('fechaActual', 'horaActual');
  if (window.inicializarEstadoImpresoraUI) {
    window.inicializarEstadoImpresoraUI();
  }

  const usuarioActivoStr = localStorage.getItem('usuarioActivo');
  if (usuarioActivoStr) {
    try {
      const usuarioActivo = JSON.parse(usuarioActivoStr);
      const bienvenidaEl = document.querySelector('.hero-left h2');
      if (bienvenidaEl) {
        bienvenidaEl.textContent = `¡Bienvenido, ${usuarioActivo.nombre || usuarioActivo.usuario}!`;
      }
    } catch (e) {
      // Ignorar sesión corrupta
    }
  }

  async function cargarIngresosTotales() {
    try {
      const res = await window.parkingAPI.reports.getDailyIncome();
      const total = (res && res.total) || 0;
      document.getElementById('ingresosDiaAmount').textContent = `$${total.toLocaleString('es-CO')}`;
    } catch (err) {
      console.error('Error al cargar ingresos en el menú:', err);
    }
  }

  cargarIngresosTotales();
})();
