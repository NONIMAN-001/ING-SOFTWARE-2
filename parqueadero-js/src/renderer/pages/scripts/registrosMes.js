(function () {
  window.iniciarReloj('fechaActual', 'horaActual');

  const ahora = new Date();
  document.getElementById('selectMes').value = String(ahora.getMonth() + 1);
  document.getElementById('selectAnio').value = String(ahora.getFullYear());

  let cierresActuales = [];

  async function cargarHistorialMes() {
    const mesSeleccionado = document.getElementById('selectMes').value;
    const anioSeleccionado = document.getElementById('selectAnio').value;

    try {
      const res = await window.parkingAPI.reports.getMonthlyClosures(mesSeleccionado, anioSeleccionado);
      cierresActuales = (res && res.ok && Array.isArray(res.cierres)) ? res.cierres : [];
      if (res && !res.ok && res.error) {
        window.mostrarNotificacion({ tipo: 'error', titulo: 'Error al cargar historial', mensaje: res.error });
      }
    } catch (err) {
      cierresActuales = [];
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Error de consulta',
        mensaje: 'No se pudo cargar el historial mensual.'
      });
    }

    cierresActuales.sort((a, b) => new Date(b.fecha || b.timestamp) - new Date(a.fecha || a.timestamp));

    let gananciaTotal = 0;
    let totalVehiculos = 0;
    cierresActuales.forEach((c) => {
      gananciaTotal += Number(c.gananciaTotal) || Number(c.gananciasFinales) || 0;
      totalVehiculos += Number(c.cantidadVehiculos) || 0;
    });

    document.getElementById('kpiGananciaTotal').textContent = `$${gananciaTotal.toLocaleString('es-CO')}`;
    document.getElementById('kpiTotalVehiculos').textContent = `${totalVehiculos.toLocaleString('es-CO')} vehículos`;
    document.getElementById('kpiDiasCerrados').textContent = `${cierresActuales.length} días`;

    const tbody = document.getElementById('tableBodyMes');
    tbody.innerHTML = '';

    if (cierresActuales.length === 0) {
      tbody.innerHTML = `
        <div class="table-empty-state no-print">
          <svg width="44" height="44" fill="none" stroke="#001299" stroke-width="1.5" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          <h3 class="empty-title">No hay registros de cierre para el período seleccionado</h3>
          <p class="empty-subtitle">Cuando el administrador limpie el sistema al final del día ("Vaciar registros"), los datos de afluencia y ganancias finales quedarán registrados automáticamente aquí.</p>
        </div>`;
      return;
    }

      cierresActuales.forEach((c) => {
      const diaTexto = c.dia || (c.fecha ? new Date(c.fecha).toLocaleDateString('es-CO', {
        weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit'
      }) : 'Día cerrado');
      const cantidadVehiculos = Number(c.cantidadVehiculos) || 0;
      const vehiculosCobrados = Number(c.vehiculosCobrados) || cantidadVehiculos;
      const ganancia = Number(c.gananciaTotal) || Number(c.gananciasFinales) || 0;
      const escDia = String(diaTexto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      tbody.innerHTML += `
        <div class="table-row-mes">
          <div class="badge-dia">
            <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            ${escDia}
          </div>
          <div style="font-weight: 600;">${cantidadVehiculos} vehículos</div>
          <div>${vehiculosCobrados} cobrados</div>
          <div class="col-ganancia">$${ganancia.toLocaleString('es-CO')}</div>
        </div>`;
    });
  }

  document.getElementById('btnCopiarGanancias').addEventListener('click', () => {
    if (cierresActuales.length === 0) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Sin datos para copiar',
        mensaje: 'No hay registros en el período seleccionado para copiar.'
      });
      return;
    }

    const ordenados = [...cierresActuales].sort((a, b) => new Date(a.fecha || a.timestamp) - new Date(b.fecha || b.timestamp));
    let textoCopia = 'Día / Fecha\tGanancia Total\n';
    let totalSuma = 0;

    ordenados.forEach((c) => {
      const dia = c.dia || c.fecha;
      const valor = Number(c.gananciaTotal) || Number(c.gananciasFinales) || 0;
      totalSuma += valor;
      textoCopia += `${dia}\t$${valor.toLocaleString('es-CO')}\n`;
    });
    textoCopia += `TOTAL\t$${totalSuma.toLocaleString('es-CO')}`;

    navigator.clipboard.writeText(textoCopia).then(() => {
      window.mostrarNotificacion({
        tipo: 'success',
        titulo: 'Copiado al portapapeles',
        mensaje: 'Columna de ganancias totales de cada día copiada exitosamente.'
      });
    }).catch(() => {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Error al copiar',
        mensaje: 'No se pudo copiar automáticamente al portapapeles.'
      });
    });
  });

  document.getElementById('btnEliminarHistorial').addEventListener('click', async () => {
    const pass = document.getElementById('passAdminEliminarMes').value.trim();
    const tipo = document.getElementById('tipoEliminacionMes').value;
    const mes = document.getElementById('selectMes').value;
    const anio = document.getElementById('selectAnio').value;

    if (!pass) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Digitar contraseña',
        mensaje: 'Debe ingresar la contraseña de administrador para autorizar la eliminación.'
      });
      document.getElementById('passAdminEliminarMes').focus();
      return;
    }

    const mensajeConfirm = tipo === 'todos'
      ? '⚠️ ADVERTENCIA: ¿Está seguro de eliminar TODOS los registros de todos los meses del historial? Esta acción no se puede deshacer.'
      : `⚠️ ADVERTENCIA: ¿Está seguro de eliminar los registros del mes ${mes}/${anio}?`;

    const confirmado = window.mostrarConfirmacion
      ? await window.mostrarConfirmacion(mensajeConfirm, { titulo: 'Confirmar eliminación' })
      : false;
    if (confirmado) {
      try {
        const res = await window.parkingAPI.reports.deleteMonthlyClosures(tipo, mes, anio, pass);
        if (res && res.exito) {
          document.getElementById('passAdminEliminarMes').value = '';
          window.mostrarNotificacion({
            tipo: 'success',
            titulo: 'Eliminación exitosa',
            mensaje: `Se eliminaron ${res.eliminados} registros de cierre del historial.`
          });
          await cargarHistorialMes();
        } else {
          window.mostrarNotificacion({
            tipo: 'error',
            titulo: 'Error de autorización',
            mensaje: (res && res.mensaje) || 'Contraseña de administrador incorrecta.'
          });
        }
      } catch (err) {
        window.mostrarNotificacion({
          tipo: 'error',
          titulo: 'Error',
          mensaje: 'No se pudo completar la eliminación del historial.'
        });
      }
    }
  });

  document.getElementById('selectMes').addEventListener('change', cargarHistorialMes);
  document.getElementById('selectAnio').addEventListener('change', cargarHistorialMes);
  document.getElementById('btnImprimirMes').addEventListener('click', () => window.print());
  document.addEventListener('DOMContentLoaded', cargarHistorialMes);
})();
