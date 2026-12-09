(function () {
  window.iniciarReloj('fechaActual', 'horaActual');
  if (window.inicializarEstadoImpresoraUI) {
    window.inicializarEstadoImpresoraUI();
  }

  function esEnteroPositivo(valorStr) {
    if (!valorStr || !/^\d+$/.test(valorStr)) return false;
    const num = Number(valorStr);
    return Number.isFinite(num) && Number.isInteger(num) && num > 0;
  }

  function esGraciaValida(valorStr) {
    if (valorStr === '' || !/^\d+$/.test(valorStr)) return false;
    const num = Number(valorStr);
    return Number.isInteger(num) && num >= 0 && num <= 59;
  }

  async function cargarTarifas() {
    try {
      const res = await window.parkingAPI.tariffs.getAll();
      const tarifas = res && res.tarifas;
      if (tarifas) {
        if (tarifas.CARRO) {
          const cBase = tarifas.CARRO.fraccion60 || tarifas.CARRO.fraccion || '';
          document.getElementById('carroFraccion15').value = tarifas.CARRO.fraccion15 ?? cBase;
          document.getElementById('carroFraccion30').value = tarifas.CARRO.fraccion30 ?? cBase;
          document.getElementById('carroFraccion45').value = tarifas.CARRO.fraccion45 ?? cBase;
          document.getElementById('carroFraccion60').value = tarifas.CARRO.fraccion60 ?? cBase;
          document.getElementById('carroDia').value = tarifas.CARRO.dia || '';
          document.getElementById('carroMedia').value = tarifas.CARRO.media_mensualidad || '';
          document.getElementById('carroMensualidad').value = tarifas.CARRO.mensualidad || '';
        }
        if (tarifas.MOTO) {
          const mBase = tarifas.MOTO.fraccion60 || tarifas.MOTO.fraccion || '';
          document.getElementById('motoFraccion15').value = tarifas.MOTO.fraccion15 ?? mBase;
          document.getElementById('motoFraccion30').value = tarifas.MOTO.fraccion30 ?? mBase;
          document.getElementById('motoFraccion45').value = tarifas.MOTO.fraccion45 ?? mBase;
          document.getElementById('motoFraccion60').value = tarifas.MOTO.fraccion60 ?? mBase;
          document.getElementById('motoDia').value = tarifas.MOTO.dia || '';
          document.getElementById('motoMedia').value = tarifas.MOTO.media_mensualidad || '';
          document.getElementById('motoMensualidad').value = tarifas.MOTO.mensualidad || '';
        }
      }
      const graciaEl = document.getElementById('tiempoGracia');
      if (graciaEl && res && res.tiempoGraciaMinutos !== undefined) {
        graciaEl.value = String(res.tiempoGraciaMinutos);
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

    const idsCampos = [
      'carroFraccion15',
      'carroFraccion30',
      'carroFraccion45',
      'carroFraccion60',
      'carroDia',
      'carroMedia',
      'carroMensualidad',
      'motoFraccion15',
      'motoFraccion30',
      'motoFraccion45',
      'motoFraccion60',
      'motoDia',
      'motoMedia',
      'motoMensualidad'
    ];

    const rawValores = {};
    for (const id of idsCampos) {
      const val = document.getElementById(id).value.trim();
      if (!esEnteroPositivo(val)) {
        window.mostrarNotificacion({
          tipo: 'warning',
          titulo: 'Tarifa inválida',
          mensaje: `El campo ${id} debe ser un número entero positivo mayor a cero (sin texto, negativos ni decimales).`
        });
        document.getElementById(id).focus();
        return;
      }
      rawValores[id] = Number(val);
    }

    const graciaEl = document.getElementById('tiempoGracia');
    const graciaRaw = graciaEl ? graciaEl.value.trim() : '6';
    if (!esGraciaValida(graciaRaw)) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Tiempo de gracia inválido',
        mensaje: 'El tiempo de gracia debe ser un número entero entre 0 y 59 minutos.'
      });
      if (graciaEl) graciaEl.focus();
      return;
    }

    const nuevasTarifas = {
      CARRO: {
        fraccion15: rawValores.carroFraccion15,
        fraccion30: rawValores.carroFraccion30,
        fraccion45: rawValores.carroFraccion45,
        fraccion60: rawValores.carroFraccion60,
        fraccion: rawValores.carroFraccion60,
        dia: rawValores.carroDia,
        media_mensualidad: rawValores.carroMedia,
        mensualidad: rawValores.carroMensualidad
      },
      MOTO: {
        fraccion15: rawValores.motoFraccion15,
        fraccion30: rawValores.motoFraccion30,
        fraccion45: rawValores.motoFraccion45,
        fraccion60: rawValores.motoFraccion60,
        fraccion: rawValores.motoFraccion60,
        dia: rawValores.motoDia,
        media_mensualidad: rawValores.motoMedia,
        mensualidad: rawValores.motoMensualidad
      }
    };

    try {
      const res = await window.parkingAPI.tariffs.update(nuevasTarifas, pass, Number(graciaRaw));
      if (res && res.exito) {
        window.mostrarNotificacion({
          tipo: 'success',
          titulo: 'Actualización exitosa',
          mensaje: 'Los datos se actualizaron correctamente.'
        });
        document.getElementById('passAdminTarifas').value = '';
      } else {
        const esAuth = res && res.mensaje && res.mensaje.toLowerCase().includes('contraseña');
        window.mostrarNotificacion({
          tipo: esAuth ? 'auth' : 'warning',
          titulo: esAuth ? 'Digitar contraseña' : 'Valor inválido',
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
