(function () {
  window.iniciarReloj('fechaActual', 'horaActual');
  if (window.inicializarEstadoImpresoraUI) {
    window.inicializarEstadoImpresoraUI();
  }

  const MAX_TARIFA = 999999999;
  const MAX_TOLERANCIA = 59;
  const NOMBRE_TIPO = { CARRO: 'Carro', MOTO: 'Moto' };
  const ID_TIPO = { CARRO: 'carro', MOTO: 'moto' };
  const DEFINICION_CAMPOS = [
    { sufijo: 'Fraccion15', campo: 'fraccion15', nombre: 'Fracción de 15 min' },
    { sufijo: 'Fraccion30', campo: 'fraccion30', nombre: 'Fracción de 30 min' },
    { sufijo: 'Fraccion45', campo: 'fraccion45', nombre: 'Fracción de 45 min' },
    { sufijo: 'Fraccion60', campo: 'fraccion60', nombre: 'Fracción de 60 min' },
    { sufijo: 'Dia', campo: 'dia', nombre: 'Día completo' },
    { sufijo: 'Media', campo: 'media_mensualidad', nombre: 'Media mensualidad' },
    { sufijo: 'Mensualidad', campo: 'mensualidad', nombre: 'Mensualidad' }
  ];
  const CAMPOS = [];
  ['CARRO', 'MOTO'].forEach((tipo) => {
    DEFINICION_CAMPOS.forEach((d) => {
      CAMPOS.push({
        id: ID_TIPO[tipo] + d.sufijo,
        tipo,
        campo: d.campo,
        nombre: `${d.nombre} de ${NOMBRE_TIPO[tipo]}`
      });
    });
  });

  function aviso(titulo, mensaje, tipo = 'warning') {
    window.mostrarNotificacion({ tipo, titulo, mensaje });
  }

  function actualizarTextoRegla(tolerancia) {
    const el = document.getElementById('textoReglaTolerancia');
    if (!el) return;
    el.textContent = `El cobro por fracción se hace por tramos de 15, 30, 45 y 60 minutos. Durante los primeros ${tolerancia} minutos de gracia el cobro es $0.`;
  }

  // Los campos solo aceptan dígitos: se eliminan letras, signos, puntos y espacios al escribir o pegar.
  function soloDigitos(input, etiqueta) {
    input.addEventListener('input', () => {
      const limpio = input.value.replace(/\D+/g, '');
      if (limpio !== input.value) {
        input.value = limpio;
        aviso('Solo números', `${etiqueta}: solo se permiten números enteros positivos (sin letras, signos ni decimales).`);
      }
      input.classList.remove('input-invalida');
    });
  }

  CAMPOS.forEach((c) => soloDigitos(document.getElementById(c.id), c.nombre));
  soloDigitos(document.getElementById('toleranciaMinutos'), 'Tiempo de prórroga');

  async function cargarTarifas() {
    try {
      const res = await window.parkingAPI.tariffs.getAll();
      const tarifas = res && res.tarifas;
      if (tarifas) {
        CAMPOS.forEach((c) => {
          const base = tarifas[c.tipo] ? tarifas[c.tipo].fraccion60 || tarifas[c.tipo].fraccion : '';
          let valor = tarifas[c.tipo] ? tarifas[c.tipo][c.campo] : '';
          if ((valor === undefined || valor === null || valor === '') && c.campo.startsWith('fraccion')) valor = base;
          document.getElementById(c.id).value = valor !== undefined && valor !== null ? String(valor) : '';
        });
      }
      const tol = res && Number.isInteger(res.tiempoGraciaMinutos) ? res.tiempoGraciaMinutos : 6;
      document.getElementById('toleranciaMinutos').value = String(tol);
      actualizarTextoRegla(tol);
    } catch (err) {
      console.error('Error al cargar tarifas:', err);
    }
  }

  document.addEventListener('DOMContentLoaded', cargarTarifas);

  function leerYValidar() {
    const nuevasTarifas = { CARRO: {}, MOTO: {} };
    for (const c of CAMPOS) {
      const input = document.getElementById(c.id);
      const texto = input.value.trim();
      if (!/^\d+$/.test(texto)) {
        input.classList.add('input-invalida');
        input.focus();
        return { error: `${c.nombre}: ingrese un valor numérico. No se permiten campos vacíos, texto ni valores negativos.` };
      }
      const valor = Number(texto);
      if (valor <= 0) {
        input.classList.add('input-invalida');
        input.focus();
        return { error: `${c.nombre}: la tarifa debe ser mayor a $0.` };
      }
      if (valor > MAX_TARIFA) {
        input.classList.add('input-invalida');
        input.focus();
        return { error: `${c.nombre}: la tarifa no puede superar $${MAX_TARIFA.toLocaleString('es-CO')}.` };
      }
      nuevasTarifas[c.tipo][c.campo] = valor;
    }

    ['CARRO', 'MOTO'].forEach((tipo) => {
      nuevasTarifas[tipo].fraccion = nuevasTarifas[tipo].fraccion60;
    });

    const tolInput = document.getElementById('toleranciaMinutos');
    const tolTexto = tolInput.value.trim();
    if (!/^\d+$/.test(tolTexto) || Number(tolTexto) > MAX_TOLERANCIA) {
      tolInput.classList.add('input-invalida');
      tolInput.focus();
      return { error: `Tiempo de prórroga: ingrese un número entero entre 0 y ${MAX_TOLERANCIA} minutos.` };
    }

    return { nuevasTarifas, toleranciaMinutos: Number(tolTexto) };
  }

  document.getElementById('btnGuardarTarifas').addEventListener('click', async () => {
    const lectura = leerYValidar();
    if (lectura.error) {
      aviso('Valor de tarifa inválido', lectura.error, 'error');
      return;
    }

    const passInput = document.getElementById('passAdminTarifas');
    const pass = passInput.value.trim();
    if (!pass) {
      aviso('Digitar contraseña', 'Ingrese la contraseña de administrador para aplicar los cambios.', 'auth');
      passInput.focus();
      return;
    }

    try {
      const res = await window.parkingAPI.tariffs.update(lectura.nuevasTarifas, pass, lectura.toleranciaMinutos);
      if (res && res.exito) {
        aviso('Actualización exitosa', 'Las tarifas y el tiempo de prórroga se actualizaron correctamente.', 'success');
        passInput.value = '';
        actualizarTextoRegla(res.tiempoGraciaMinutos !== undefined ? res.tiempoGraciaMinutos : lectura.toleranciaMinutos);
      } else {
        const mensaje = (res && res.mensaje) || 'No se pudieron guardar las tarifas.';
        const esClave = /contraseña/i.test(mensaje);
        aviso(esClave ? 'Contraseña incorrecta' : 'No se guardaron los cambios', mensaje, esClave ? 'auth' : 'error');
      }
    } catch (err) {
      aviso('Error al guardar', 'Ocurrió un problema escribiendo en la base de datos.', 'error');
    }
  });

  document.getElementById('passAdminTarifas').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      document.getElementById('btnGuardarTarifas').click();
    }
  });
})();
