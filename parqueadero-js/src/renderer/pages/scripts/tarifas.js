(function () {
  window.iniciarReloj('fechaActual', 'horaActual');
  if (window.inicializarEstadoImpresoraUI) {
    window.inicializarEstadoImpresoraUI();
  }

  async function cargarTarifas() {
    try {
      const res = await window.parkingAPI.tariffs.getAll();
      const tarifas = res && res.tarifas;
      if (tarifas) {
        if (tarifas.CARRO) {
          document.getElementById('carroFraccion').value = tarifas.CARRO.fraccion || '';
          document.getElementById('carroDia').value = tarifas.CARRO.dia || '';
          document.getElementById('carroMedia').value = tarifas.CARRO.media_mensualidad || '';
          document.getElementById('carroMensualidad').value = tarifas.CARRO.mensualidad || '';
        }
        if (tarifas.MOTO) {
          document.getElementById('motoFraccion').value = tarifas.MOTO.fraccion || '';
          document.getElementById('motoDia').value = tarifas.MOTO.dia || '';
          document.getElementById('motoMedia').value = tarifas.MOTO.media_mensualidad || '';
          document.getElementById('motoMensualidad').value = tarifas.MOTO.mensualidad || '';
        }
      }
    } catch (err) {
      console.error('Error al cargar tarifas:', err);
    }
  }

  document.addEventListener('DOMContentLoaded', cargarTarifas);

  document.getElementById('btnGuardarTarifas').addEventListener('click', async () => {
    const pass = document.getElementById('passAdminTarifas').value.trim();
    if (!pass) {
      window.mostrarNotificacion({
        tipo: 'auth',
        titulo: 'Digitar contraseña',
        mensaje: 'Ingrese su contraseña para acceder al sistema.'
      });
      document.getElementById('passAdminTarifas').focus();
      return;
    }

    const nuevasTarifas = {
      CARRO: {
        fraccion: Number(document.getElementById('carroFraccion').value) || 1500,
        dia: Number(document.getElementById('carroDia').value) || 15000,
        media_mensualidad: Number(document.getElementById('carroMedia').value) || 80000,
        mensualidad: Number(document.getElementById('carroMensualidad').value) || 150000
      },
      MOTO: {
        fraccion: Number(document.getElementById('motoFraccion').value) || 1000,
        dia: Number(document.getElementById('motoDia').value) || 10000,
        media_mensualidad: Number(document.getElementById('motoMedia').value) || 50000,
        mensualidad: Number(document.getElementById('motoMensualidad').value) || 90000
      }
    };

    try {
      const res = await window.parkingAPI.tariffs.update(nuevasTarifas, pass);
      if (res && res.exito) {
        window.mostrarNotificacion({
          tipo: 'success',
          titulo: 'Actualización exitosa',
          mensaje: 'Los datos se actualizaron correctamente.'
        });
        document.getElementById('passAdminTarifas').value = '';
      } else {
        window.mostrarNotificacion({
          tipo: 'auth',
          titulo: 'Digitar contraseña',
          mensaje: (res && res.mensaje) || 'Contraseña de autorización incorrecta. Verifique e intente de nuevo.'
        });
      }
    } catch (err) {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Error al guardar',
        mensaje: 'Ocurrió un problema escribiendo en la base de datos.'
      });
    }
  });

  document.getElementById('passAdminTarifas').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      document.getElementById('btnGuardarTarifas').click();
    }
  });
})();
