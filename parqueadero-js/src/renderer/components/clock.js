(function () {
  function iniciarReloj(fechaId = 'fechaActual', horaId = 'horaActual', extraFechaId = null) {
    function actualizar() {
      const ahora = new Date();
      const fechaForm = ahora.toLocaleDateString('es-ES', {
        weekday: 'long',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      const horaForm = ahora.toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });

      const fechaEl = document.getElementById(fechaId);
      const horaEl = document.getElementById(horaId);
      if (fechaEl) fechaEl.textContent = fechaForm;
      if (horaEl) horaEl.textContent = horaForm;

      if (extraFechaId) {
        const extraEl = document.getElementById(extraFechaId);
        if (extraEl) extraEl.textContent = fechaForm;
      }
    }

    actualizar();
    return setInterval(actualizar, 1000);
  }

  window.iniciarReloj = iniciarReloj;
})();
