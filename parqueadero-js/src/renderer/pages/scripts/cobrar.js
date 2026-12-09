(function () {
  let placaConsultada = null;
  let registroConsultado = null;

  window.iniciarReloj('fechaActual', 'horaActual');
  if (window.inicializarEstadoImpresoraUI) {
    window.inicializarEstadoImpresoraUI();
  }

  function limpiarPantalla() {
    placaConsultada = null;
    registroConsultado = null;
    document.getElementById('buscarPlaca').value = '';
    document.getElementById('tipoVehiculoVal').textContent = '---';
    document.getElementById('tipoServicioVal').textContent = '---';
    document.getElementById('horaEntradaVal').textContent = '--:--';
    document.getElementById('horaSalidaVal').textContent = '--:--';
    document.getElementById('tiempoPermanenciaVal').textContent = '-- h -- min';
    document.getElementById('nombreVal').textContent = '---';
    document.getElementById('cedulaVal').textContent = '---';
    document.getElementById('telefonoVal').textContent = '---';
    document.getElementById('cobroTotalVal').textContent = '$0';

    const btnCobrar = document.getElementById('btnCobrar');
    btnCobrar.disabled = true;
    btnCobrar.style.opacity = '0.5';
    btnCobrar.style.cursor = 'not-allowed';

    const btnRenovar = document.getElementById('btnRenovarSuscripcion');
    if (btnRenovar) btnRenovar.style.display = 'none';

    document.getElementById('buscarPlaca').focus();
  }

  document.getElementById('btnLimpiar').addEventListener('click', limpiarPantalla);

  document.getElementById('btnBuscar').addEventListener('click', async () => {
    const inputBuscar = document.getElementById('buscarPlaca');
    const placa = inputBuscar.value.trim().toUpperCase();

    if (!placa) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Llenar parámetros',
        mensaje: 'Complete los campos requeridos para continuar.'
      });
      inputBuscar.focus();
      return;
    }

    try {
      const preview = await window.parkingAPI.vehicles.previewExit(placa);
      if (!preview || !preview.exito) {
        window.mostrarNotificacion({
          tipo: 'error',
          titulo: 'Atención requerida',
          mensaje: (preview && preview.mensaje) || `El vehículo ${placa} no se encuentra o ya fue cobrado.`
        });
        limpiarPantalla();
        return;
      }

      const reg = preview.registro;
      document.getElementById('tipoVehiculoVal').textContent = reg.tipoVehiculo;
      document.getElementById('tipoServicioVal').textContent = reg.tipoServicio.replace('_', ' ').toUpperCase();

      const opcionesHora = { hour: '2-digit', minute: '2-digit', hour12: true };
      const fechaEntrada = new Date(reg.entrada);
      const ahora = new Date(preview.ahora);
      document.getElementById('horaEntradaVal').textContent = fechaEntrada.toLocaleTimeString('es-CO', opcionesHora);
      document.getElementById('horaSalidaVal').textContent = ahora.toLocaleTimeString('es-CO', opcionesHora);
      document.getElementById('tiempoPermanenciaVal').textContent = `${Math.floor(preview.diffMinutos / 60)} h ${preview.diffMinutos % 60} min`;
      document.getElementById('cobroTotalVal').textContent = `$${(preview.cobroPreview || 0).toLocaleString('es-CO')}`;

      if (preview.cliente) {
        document.getElementById('nombreVal').textContent = preview.cliente.nombre || 'No registrado';
        document.getElementById('cedulaVal').textContent = preview.cliente.cedula || 'N/A';
        document.getElementById('telefonoVal').textContent = preview.cliente.telefono || 'No registrado';
      } else {
        document.getElementById('nombreVal').textContent = 'Servicio Ocasional';
        document.getElementById('cedulaVal').textContent = 'N/A';
        document.getElementById('telefonoVal').textContent = 'N/A';
      }

      placaConsultada = reg.placa;
      registroConsultado = reg;
      const btnCobrar = document.getElementById('btnCobrar');
      btnCobrar.disabled = false;
      btnCobrar.style.opacity = '1';
      btnCobrar.style.cursor = 'pointer';

      const btnRenovar = document.getElementById('btnRenovarSuscripcion');
      if (btnRenovar) {
        const esSuscripcion = reg.tipoServicio === 'mensualidad' || reg.tipoServicio === 'media_mensualidad';
        btnRenovar.style.display = esSuscripcion ? 'inline-flex' : 'none';
      }
    } catch (err) {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Error del sistema',
        mensaje: 'No se pudo consultar el vehículo.'
      });
    }
  });

  document.getElementById('buscarPlaca').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      document.getElementById('btnBuscar').click();
    }
  });

  const btnRenovarEl = document.getElementById('btnRenovarSuscripcion');
  if (btnRenovarEl) {
    btnRenovarEl.addEventListener('click', async () => {
      if (!placaConsultada || !registroConsultado) return;
      try {
        const res = await window.parkingAPI.vehicles.renewSubscription({
          placa: placaConsultada,
          tipoVehiculo: registroConsultado.tipoVehiculo,
          tipoServicio: registroConsultado.tipoServicio
        });

        if (res && res.exito) {
          const nuevaFecha = new Date(res.fechaVencimiento).toLocaleDateString('es-CO');
          window.mostrarNotificacion({
            tipo: 'success',
            titulo: 'Renovación exitosa',
            mensaje: `Suscripción renovada por $${(res.cobro || 0).toLocaleString('es-CO')}. Nueva vigencia hasta ${nuevaFecha}.`
          });
          document.getElementById('cobroTotalVal').textContent = `$${(res.cobro || 0).toLocaleString('es-CO')}`;
        } else {
          window.mostrarNotificacion({
            tipo: 'error',
            titulo: 'Error en renovación',
            mensaje: (res && res.mensaje) || 'No se pudo renovar la suscripción.'
          });
        }
      } catch (err) {
        window.mostrarNotificacion({
          tipo: 'error',
          titulo: 'Error del sistema',
          mensaje: 'No se pudo renovar la suscripción.'
        });
      }
    });
  }

  document.getElementById('btnCobrar').addEventListener('click', async () => {
    if (!placaConsultada) return;

    try {
      const resultado = await window.parkingAPI.vehicles.registerExit(placaConsultada);

      if (resultado && resultado.exito) {
        const deseaImprimir = document.getElementById('chkImprimirTicket').checked;

        window.mostrarNotificacion({
          tipo: 'success',
          titulo: 'Cobro exitoso',
          mensaje: deseaImprimir
            ? 'El cobro se realizó. El comprobante está listo.'
            : `Cobro de $${(resultado.datosCobro.cobro || 0).toLocaleString('es-CO')} procesado. Cupo liberado (sin imprimir ticket).`
        });

        if (deseaImprimir) {
          const clienteData = resultado.cliente;
          const datosTicket = {
            placa: placaConsultada,
            tipoVehiculo: resultado.datosCobro.tipoVehiculo,
            tipoServicio: resultado.datosCobro.tipoServicio,
            entrada: resultado.datosCobro.entrada,
            salida: resultado.datosCobro.salida,
            cobro: resultado.datosCobro.cobro,
            nombre: clienteData ? clienteData.nombre : document.getElementById('nombreVal').textContent,
            cedula: clienteData ? clienteData.cedula : document.getElementById('cedulaVal').textContent,
            telefono: clienteData ? clienteData.telefono : document.getElementById('telefonoVal').textContent
          };

          if (window.PrinterService) {
            await window.PrinterService.imprimirTicketCobro(datosTicket);
          }
          if (window.TicketsUI) {
            window.TicketsUI.mostrarTicketCobro(datosTicket, (d) => {
              if (window.PrinterService) window.PrinterService.imprimirTicketCobro(d);
            });
          }
        }

        limpiarPantalla();
      } else {
        window.mostrarNotificacion({
          tipo: 'error',
          titulo: 'Atención requerida',
          mensaje: (resultado && resultado.mensaje) || 'Error al procesar el cobro.'
        });
      }
    } catch (err) {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Error del sistema',
        mensaje: 'No se pudo procesar el cobro.'
      });
    }
  });
})();
