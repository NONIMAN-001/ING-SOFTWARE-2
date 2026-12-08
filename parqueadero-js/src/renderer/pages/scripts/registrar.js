(function () {
  window.iniciarReloj('fechaActual', 'horaActual');
  if (window.inicializarEstadoImpresoraUI) {
    window.inicializarEstadoImpresoraUI();
  }

  document.getElementById('btnRegistrar').addEventListener('click', async () => {
    const inputPlaca = document.getElementById('placa');
    const placa = inputPlaca.value.trim().toUpperCase();
    const tipoVehiculo = document.getElementById('tipoVehiculo').value;
    const tipoServicio = document.getElementById('tipoServicio').value;
    const nombre = document.getElementById('nombre').value.trim();
    const cedula = document.getElementById('cedula').value.trim();
    const telefono = document.getElementById('telefono').value.trim();

    if (!placa) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Llenar parámetros',
        mensaje: 'Complete los campos requeridos para continuar.'
      });
      inputPlaca.focus();
      return;
    }

    const datosCliente = (nombre || cedula || telefono) ? { nombre, cedula, telefono } : null;

    try {
      const resultado = await window.parkingAPI.vehicles.registerEntry({
        placa,
        tipoVehiculo,
        tipoServicio,
        datosCliente
      });

      if (resultado && resultado.exito) {
        window.mostrarNotificacion({
          tipo: 'success',
          titulo: 'Registro exitoso',
          mensaje: 'El vehículo se registró correctamente.'
        });

        let tarifaTexto = '---';
        try {
          const tarifasRes = await window.parkingAPI.tariffs.getAll();
          const t = tarifasRes && tarifasRes.tarifas && tarifasRes.tarifas[tipoVehiculo];
          if (t) {
            if (tipoServicio === 'fraccion' || tipoServicio === 'COMUN') {
              tarifaTexto = `$${t.fraccion.toLocaleString('es-CO')} / hora`;
            } else if (tipoServicio === 'dia') {
              tarifaTexto = `$${t.dia.toLocaleString('es-CO')} / Día`;
            } else if (tipoServicio === 'media_mensualidad') {
              tarifaTexto = `$${t.media_mensualidad.toLocaleString('es-CO')} / Quincena`;
            } else if (tipoServicio === 'mensualidad') {
              tarifaTexto = `$${t.mensualidad.toLocaleString('es-CO')} / Mes`;
            }
          }
        } catch (e) {
          // Usar texto por defecto si falla lectura de tarifa
        }

        const datosTicket = {
          placa: (resultado.registro && resultado.registro.placa) || placa,
          tipoVehiculo,
          tipoServicio: (resultado.registro && resultado.registro.tipoServicio) || tipoServicio,
          entrada: (resultado.registro && resultado.registro.entrada) || new Date().toISOString(),
          nombre,
          cedula,
          telefono,
          tarifaTexto
        };

        if (window.PrinterService) {
          await window.PrinterService.imprimirTicketIngreso(datosTicket);
        }

        if (window.TicketsUI) {
          window.TicketsUI.mostrarTicketRegistro(datosTicket, (d) => {
            if (window.PrinterService) window.PrinterService.imprimirTicketIngreso(d);
          });
        }

        inputPlaca.value = '';
        document.getElementById('nombre').value = '';
        document.getElementById('cedula').value = '';
        document.getElementById('telefono').value = '';
        inputPlaca.focus();
      } else {
        window.mostrarNotificacion({
          tipo: 'error',
          titulo: 'Atención requerida',
          mensaje: (resultado && resultado.mensaje) || 'No se pudo registrar el vehículo.'
        });
      }
    } catch (err) {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Error del sistema',
        mensaje: 'Error al comunicarse con la base de datos.'
      });
    }
  });
})();
