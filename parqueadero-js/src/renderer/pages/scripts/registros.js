(function () {
  window.iniciarReloj('fechaActual', 'horaActual', 'revenueDate');

  let registroEditandoId = null;
  let registroEditandoOriginal = null;

  const modalEditarRegistro = document.getElementById('modalEditarRegistro');
  const seccionTipo1 = document.getElementById('seccionTipo1');
  const seccionTipo2 = document.getElementById('seccionTipo2');
  const modalEditTitle = document.getElementById('modalEditTitle');
  const modalEditSubtitle = document.getElementById('modalEditSubtitle');
  const editPasswordAuth = document.getElementById('editPasswordAuth');

  function limpiarMontoNumerico(val) {
    return parseFloat(String(val || '').replace(/[^0-9.]/g, '')) || 0;
  }

  function escaparHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function cargarRegistros() {
    const tipo = document.getElementById('tipoRegistro').value;
    try {
      const res = await window.parkingAPI.reports.getHistory(tipo);
      if (res && res.ok) {
        const ingresosTotales = res.ingresosTotales || 0;
        document.getElementById('revenueAmount').textContent = `$${ingresosTotales.toLocaleString('es-CO')}`;
        renderizarTabla(res.registros || [], tipo, res.clientes || []);
      } else {
        document.getElementById('revenueAmount').textContent = '$0';
        renderizarTabla([], tipo, []);
        if (res && res.error) {
          window.mostrarNotificacion('❌ Error al cargar historial: ' + res.error, true);
        }
      }
    } catch (err) {
      document.getElementById('revenueAmount').textContent = '$0';
      renderizarTabla([], tipo, []);
      window.mostrarNotificacion('❌ Error al consultar el historial de registros.', true);
    }
  }

  function renderizarTabla(registros, tipo, clientes) {
    const thead = document.getElementById('tableHeader');
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = '';

    if (!registros || registros.length === 0) {
      if (tipo === 'tipo1') {
        thead.className = 'table-header-row-6';
        thead.innerHTML = '<div>Placa</div><div>Vehículo</div><div>Servicio</div><div>Entrada</div><div>Salida</div><div>Cobro</div>';
      } else {
        thead.className = 'table-header-row-7';
        thead.innerHTML = '<div>Placa</div><div>Servicio</div><div>Cliente</div><div>Cédula</div><div>Teléfono</div><div>Vencimiento</div><div>Estado suscripción</div>';
      }
      tbody.innerHTML = '<div class="table-empty-state no-print"><h3 class="empty-title">No hay registros para mostrar</h3></div>';
      return;
    }

    if (tipo === 'tipo1') {
      thead.className = 'table-header-row-6';
      thead.innerHTML = '<div>Placa</div><div>Vehículo</div><div>Servicio</div><div>Entrada</div><div>Salida</div><div>Cobro</div>';
      registros.forEach((r) => {
        const entrada = new Date(r.entrada).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
        const salida = r.salida ? new Date(r.salida).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : 'Adentro';
        const cobro = r.cobro ? `${r.cobro.toLocaleString('es-CO')}` : '---';

        const row = document.createElement('div');
        row.className = 'table-data-row-6';
        row.style.cursor = 'pointer';
        row.innerHTML = `
          <div style="font-weight:bold;">${escaparHtml(r.placa)}</div>
          <div>${escaparHtml(r.tipoVehiculo)}</div>
          <div>${escaparHtml(r.tipoServicio.toUpperCase())}</div>
          <div>${escaparHtml(entrada)}</div>
          <div>${escaparHtml(salida)}</div>
          <div class="fw-bold-blue">${escaparHtml(cobro)}</div>
        `;
        row.addEventListener('dblclick', () => abrirModalEdicion(r));
        tbody.appendChild(row);
      });
    } else {
      thead.className = 'table-header-row-7';
      thead.innerHTML = '<div>Placa</div><div>Servicio</div><div>Cliente</div><div>Cédula</div><div>Teléfono</div><div>Vencimiento</div><div>Estado suscripción</div>';

      registros.forEach((r) => {
        const cliente = (clientes || []).find((c) => c.cedula === r.cedulaCliente || c.placa === r.placa) || {
          nombre: r.nombreCliente || 'No registrado',
          telefono: r.telefonoCliente || 'N/A',
          cedula: r.cedulaCliente || 'N/A',
          fechaInicio: r.entrada,
          fechaVencimiento: new Date(new Date(r.entrada).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
        };

        const nomServicio = r.tipoServicio.replace('_', ' ').toUpperCase();
        const estadoInfo = cliente.estadoCalculado || { alDia: true, mesesPendientes: 0, texto: 'Al día' };

        const badgeHtml = estadoInfo.alDia
          ? `<span class="badge-status badge-al-dia" title="${estadoInfo.texto}"><span class="status-dot dot-green"></span> Al día</span>`
          : `<span class="badge-status badge-pendiente" title="${estadoInfo.diasVencido} días vencido"><span class="status-dot dot-red"></span> Pendiente (${estadoInfo.mesesPendientes} ${estadoInfo.mesesPendientes === 1 ? 'mes' : 'meses'})</span>`;

        const fechaVencText = cliente.fechaVencimiento
          ? new Date(cliente.fechaVencimiento).toLocaleDateString('es-CO')
          : '30 días';

        const row = document.createElement('div');
        row.className = 'table-data-row-7';
        row.style.cursor = 'pointer';
        row.innerHTML = `
          <div style="font-weight:bold;">${escaparHtml(r.placa)}</div>
          <div>${escaparHtml(nomServicio)}</div>
          <div>${escaparHtml(cliente.nombre || 'No reg.')}</div>
          <div>${escaparHtml(cliente.cedula || r.cedulaCliente || 'N/A')}</div>
          <div>${escaparHtml(cliente.telefono || 'N/A')}</div>
          <div>${escaparHtml(fechaVencText)}</div>
          <div>${badgeHtml}</div>
        `;
        row.addEventListener('dblclick', () => abrirModalEdicion(r));
        tbody.appendChild(row);
      });
    }
  }

  function abrirModalEdicion(registro) {
    registroEditandoId = registro.id;
    registroEditandoOriginal = registro;
    editPasswordAuth.value = '';

    document.getElementById('editId').value = 'REG-' + String(registro.id).slice(-5);
    document.getElementById('editPlaca').value = registro.placa || '';
    document.getElementById('editTipoVehiculo').value = registro.tipoVehiculo || 'CARRO';
    document.getElementById('editCedula').value = registro.cedulaCliente || '';
    document.getElementById('editNombre').value = registro.nombreCliente || '';
    document.getElementById('editTelefono').value = registro.telefonoCliente || '';
    document.getElementById('editObservaciones').value = registro.observaciones || '';

    if (registro.tipoServicio === 'fraccion' || registro.tipoServicio === 'dia') {
      modalEditTitle.textContent = 'Editar registro · Tipo 1';
      modalEditSubtitle.textContent = 'Fracción / Día completo · Modifique los datos del ingreso y del cobro.';
      seccionTipo1.style.display = 'block';
      seccionTipo2.style.display = 'none';

      const radio = document.querySelector(`input[name="tipo1Servicio"][value="${registro.tipoServicio}"]`);
      if (radio) radio.checked = true;
      document.getElementById('editEstado1').value = registro.salida ? 'Finalizado' : 'Activo';

      const fEntrada = new Date(registro.entrada);
      document.getElementById('editFechaEntrada').value = fEntrada.toLocaleDateString();
      document.getElementById('editHoraEntrada').value = fEntrada.toLocaleTimeString();

      if (registro.salida) {
        const fSalida = new Date(registro.salida);
        document.getElementById('editFechaSalida').value = fSalida.toLocaleDateString();
        document.getElementById('editHoraSalida').value = fSalida.toLocaleTimeString();
      } else {
        document.getElementById('editFechaSalida').value = '';
        document.getElementById('editHoraSalida').value = '';
      }

      document.getElementById('editPermanencia').value = registro.tiempoPermanencia || '';
      document.getElementById('editTarifa1').value = registro.tarifa ? `$${registro.tarifa}` : '';
      document.getElementById('editMonto1').value = registro.cobro ? `$${registro.cobro}` : '';
    } else {
      modalEditTitle.textContent = 'Editar registro · Tipo 2';
      modalEditSubtitle.textContent = 'Mensualidad / Media mensualidad · Modifique la vigencia y los valores del servicio.';
      seccionTipo1.style.display = 'none';
      seccionTipo2.style.display = 'block';

      const tipoVal = registro.tipoServicio === 'media_mensualidad' ? 'media_mensualidad' : 'mensualidad';
      const radio = document.querySelector(`input[name="tipo2Servicio"][value="${tipoVal}"]`);
      if (radio) radio.checked = true;

      document.getElementById('editEstado2').value = registro.estado || 'Activo';
      document.getElementById('editFechaReg2').value = new Date(registro.entrada).toLocaleDateString();
      document.getElementById('editInicioVigencia').value = registro.inicioVigencia || '';
      document.getElementById('editFinVigencia').value = registro.finVigencia || '';
      document.getElementById('editTarifa2').value = registro.tarifa ? `$${registro.tarifa}` : '';
      document.getElementById('editMonto2').value = registro.cobro ? `$${registro.cobro}` : '';
      document.getElementById('editSaldo2').value = registro.saldo ? `$${registro.saldo}` : '';
      document.getElementById('editEstadoPago').value = registro.estadoPago || 'Pagado';
      document.getElementById('editEstadoVigencia').value = registro.estadoVigencia || 'Vigente';
    }

    modalEditarRegistro.style.display = 'flex';
  }

  document.getElementById('btnCerrarModalEdit').addEventListener('click', () => {
    modalEditarRegistro.style.display = 'none';
  });

  document.getElementById('btnGuardarRegistro').addEventListener('click', async () => {
    const passIngresada = editPasswordAuth.value;
    if (!passIngresada) {
      window.mostrarNotificacion('⚠️ Ingrese la contraseña para autorizar cambios.', true);
      return;
    }

    const esTipo1 = registroEditandoOriginal &&
      (registroEditandoOriginal.tipoServicio === 'fraccion' || registroEditandoOriginal.tipoServicio === 'dia');

    const datos = {
      placa: document.getElementById('editPlaca').value.trim().toUpperCase(),
      tipoVehiculo: document.getElementById('editTipoVehiculo').value,
      cedulaCliente: document.getElementById('editCedula').value.trim(),
      nombreCliente: document.getElementById('editNombre').value.trim(),
      telefonoCliente: document.getElementById('editTelefono').value.trim(),
      observaciones: document.getElementById('editObservaciones').value.trim()
    };

    if (esTipo1) {
      const radioServicio = document.querySelector('input[name="tipo1Servicio"]:checked');
      if (radioServicio) datos.tipoServicio = radioServicio.value;

      const estado = document.getElementById('editEstado1').value;
      const fEntradaStr = document.getElementById('editFechaEntrada').value;
      const hEntradaStr = document.getElementById('editHoraEntrada').value;
      const fSalidaStr = document.getElementById('editFechaSalida').value;
      const hSalidaStr = document.getElementById('editHoraSalida').value;

      if (fEntradaStr && hEntradaStr) {
        const parsedIn = new Date(`${fEntradaStr} ${hEntradaStr}`);
        if (!Number.isNaN(parsedIn.getTime())) datos.entrada = parsedIn.toISOString();
      }
      if (estado === 'Finalizado' && fSalidaStr && hSalidaStr) {
        const parsedOut = new Date(`${fSalidaStr} ${hSalidaStr}`);
        if (!Number.isNaN(parsedOut.getTime())) datos.salida = parsedOut.toISOString();
      } else if (estado === 'Activo') {
        datos.salida = null;
      }

      datos.tiempoPermanencia = document.getElementById('editPermanencia').value.trim();
      datos.tarifa = limpiarMontoNumerico(document.getElementById('editTarifa1').value);
      datos.cobro = limpiarMontoNumerico(document.getElementById('editMonto1').value);
    } else {
      const radioServicio = document.querySelector('input[name="tipo2Servicio"]:checked');
      if (radioServicio) datos.tipoServicio = radioServicio.value;

      datos.estado = document.getElementById('editEstado2').value;
      datos.inicioVigencia = document.getElementById('editInicioVigencia').value.trim();
      datos.finVigencia = document.getElementById('editFinVigencia').value.trim();
      datos.tarifa = limpiarMontoNumerico(document.getElementById('editTarifa2').value);
      datos.cobro = limpiarMontoNumerico(document.getElementById('editMonto2').value);
      datos.saldo = limpiarMontoNumerico(document.getElementById('editSaldo2').value);
      datos.estadoPago = document.getElementById('editEstadoPago').value;
      datos.estadoVigencia = document.getElementById('editEstadoVigencia').value;
    }

    const res = await window.parkingAPI.reports.updateRecord(registroEditandoId, datos, passIngresada);
    if (res && res.exito) {
      window.mostrarNotificacion('✅ Registro actualizado con éxito.');
      modalEditarRegistro.style.display = 'none';
      await cargarRegistros();
    } else {
      window.mostrarNotificacion('❌ ' + ((res && res.mensaje) || 'No se pudo actualizar.'), true);
    }
  });

  document.getElementById('btnEliminarRegistro').addEventListener('click', async () => {
    const passIngresada = editPasswordAuth.value;
    if (!passIngresada) {
      window.mostrarNotificacion('⚠️ Ingrese la contraseña para autorizar eliminación.', true);
      return;
    }
    const confirmadoDel = window.mostrarConfirmacion
      ? await window.mostrarConfirmacion('¿Está seguro de eliminar permanentemente este registro?', { titulo: 'Eliminar registro' })
      : false;
    if (!confirmadoDel) return;

    const res = await window.parkingAPI.reports.deleteRecord(registroEditandoId, passIngresada);
    if (res && res.exito) {
      window.mostrarNotificacion('✅ Registro eliminado correctamente.');
      modalEditarRegistro.style.display = 'none';
      await cargarRegistros();
    } else {
      window.mostrarNotificacion('❌ ' + ((res && res.mensaje) || 'Contraseña incorrecta.'), true);
    }
  });

  document.getElementById('btnImprimir').addEventListener('click', async () => {
    try {
      await window.parkingAPI.reports.registerReportIncome();
    } catch (e) {
      console.error('Error registrando ganancias de informe:', e);
    }

    // DF-04 & DF-05: Mostrar previsualización siempre, haya o no impresora conectada
    try {
      const res = await window.parkingAPI.reports.getDailySummaryTicket();
      if (res && res.ok && res.resumen && window.TicketsUI && window.TicketsUI.mostrarTicketGananciasDia) {
        window.TicketsUI.mostrarTicketGananciasDia(res.resumen, () => {
          try {
            if (window.PrinterService && !window.PrinterService.estaConectada()) {
              window.mostrarNotificacion({
                tipo: 'printer',
                titulo: 'Impresora no conectada',
                mensaje: 'No hay impresora conectada. Puede consultar la previsualización o guardar en PDF.'
              });
            }
            window.print();
          } catch (printErr) {
            window.mostrarNotificacion({
              tipo: 'printer',
              titulo: 'Error al imprimir',
              mensaje: 'Falló el envío a impresora; la previsualización permanece disponible.'
            });
          }
        });
      }
    } catch (err) {
      console.error('Error generando previsualización del ticket:', err);
    }

    if (window.PrinterService && !window.PrinterService.estaConectada()) {
      window.mostrarNotificacion({
        tipo: 'printer',
        titulo: 'Impresora no conectada',
        mensaje: 'No hay impresora física conectada. Se muestra la previsualización en pantalla.'
      });
    }
  });

  document.getElementById('btnVaciar').addEventListener('click', async () => {
    const pass = document.getElementById('passVaciar').value.trim();
    if (!pass) {
      window.mostrarNotificacion('❌ Ingrese la contraseña de administrador para vaciar los registros.', true);
      return;
    }

    const confirmadoVaciar = window.mostrarConfirmacion
      ? await window.mostrarConfirmacion(
          '⚠️ ADVERTENCIA: Esta acción guardará las ganancias finales del día en el histórico mensual y limpiará los registros cobrados (conservando vehículos adentro y mensualidades). ¿Desea continuar?',
          { titulo: 'Confirmar cierre del día' }
        )
      : false;
    if (confirmadoVaciar) {
      try {
        const res = await window.parkingAPI.reports.clearDailyRecords(pass);
        if (res && res.exito) {
          document.getElementById('passVaciar').value = '';
          const gananciaFmt = (res.cierre && res.cierre.gananciaTotal ? res.cierre.gananciaTotal : 0).toLocaleString('es-CO');
          const vehiculosCant = (res.cierre && res.cierre.cantidadVehiculos) || 0;
          window.mostrarNotificacion(`✅ Cierre exitoso: Se guardaron ganancias finales de ${gananciaFmt} (${vehiculosCant} vehículos). Registros listos para un nuevo día.`);
          await cargarRegistros();
        } else {
          window.mostrarNotificacion('❌ ' + ((res && res.mensaje) || 'No se pudo vaciar los registros.'), true);
        }
      } catch (err) {
        window.mostrarNotificacion('❌ Error al vaciar los registros del día.', true);
      }
    }
  });

  // Botón H: Acceso protegido al historial mensual
  const btnHistorialMes = document.getElementById('btnHistorialMes');
  const modalAuthHistorial = document.getElementById('modalAuthHistorial');
  const passHistorialMes = document.getElementById('passHistorialMes');
  const btnCancelarAuthH = document.getElementById('btnCancelarAuthH');
  const btnIngresarAuthH = document.getElementById('btnIngresarAuthH');

  if (btnHistorialMes) {
    btnHistorialMes.addEventListener('click', async () => {
      const passAbajo = document.getElementById('passVaciar') ? document.getElementById('passVaciar').value.trim() : '';
      if (passAbajo) {
        const auth = await window.parkingAPI.auth.verifyAdmin(passAbajo);
        if (auth && auth.ok) {
          window.location.href = 'registros-mes.html';
          return;
        }
      }
      passHistorialMes.value = '';
      modalAuthHistorial.style.display = 'flex';
      passHistorialMes.focus();
    });
  }

  if (btnCancelarAuthH) {
    btnCancelarAuthH.addEventListener('click', () => {
      modalAuthHistorial.style.display = 'none';
    });
  }

  async function validarAccesoHistorial() {
    const inputPass = passHistorialMes.value.trim();
    const auth = await window.parkingAPI.auth.verifyAdmin(inputPass);
    if (auth && auth.ok) {
      modalAuthHistorial.style.display = 'none';
      window.mostrarNotificacion('Acceso concedido. Redirigiendo a registros del mes...');
      setTimeout(() => {
        window.location.href = 'registros-mes.html';
      }, 500);
    } else {
      window.mostrarNotificacion('❌ Contraseña de administrador incorrecta. Acceso denegado.', true);
      passHistorialMes.focus();
    }
  }

  if (btnIngresarAuthH) btnIngresarAuthH.addEventListener('click', validarAccesoHistorial);
  if (passHistorialMes) {
    passHistorialMes.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') validarAccesoHistorial();
    });
  }

  document.getElementById('tipoRegistro').addEventListener('change', cargarRegistros);
  document.addEventListener('DOMContentLoaded', cargarRegistros);
})();
