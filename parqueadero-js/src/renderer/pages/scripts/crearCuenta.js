(function () {
  const MAX_PERSONAL_LIMIT = 50;
  const CAMPOS_TEXTO_LIMITE = [
    { id: 'nombre', label: 'El nombre' },
    { id: 'apellido', label: 'El apellido' },
    { id: 'correo', label: 'El correo' }
  ];
  const EMAIL_REGEX = /^[^\s@]+@(gmail|hotmail|outlook)\.com$/i;
  const HTML_REGEX = /<[^>]*>|[<>]|javascript\s*:|on\w+\s*=/i;

  window.iniciarReloj('fechaActual', 'horaActual');

  // D-03: Bloquear visualmente en el campo al superar 50 caracteres y avisar sin truncar silenciosamente
  CAMPOS_TEXTO_LIMITE.forEach(({ id, label }) => {
    const inputEl = document.getElementById(id);
    if (!inputEl) return;
    inputEl.setAttribute('maxlength', String(MAX_PERSONAL_LIMIT));
    inputEl.addEventListener('input', () => {
      if (inputEl.value.length > MAX_PERSONAL_LIMIT) {
        window.mostrarNotificacion({
          tipo: 'warning',
          titulo: 'Límite de caracteres alcanzado',
          mensaje: `${label} no puede superar los ${MAX_PERSONAL_LIMIT} caracteres.`
        });
      }
    });
  });

  document.getElementById('btnCrearCuenta').addEventListener('click', async () => {
    const nombre = document.getElementById('nombre').value.trim();
    const apellido = document.getElementById('apellido').value.trim();
    const correo = document.getElementById('correo').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;
    const adminPasswordEl = document.getElementById('admin_password');
    const adminPassword = adminPasswordEl ? adminPasswordEl.value.trim() : '';

    if (!nombre || !apellido || !correo) {
      window.mostrarNotificacion('⚠️ Por favor complete todos los campos obligatorios.', true);
      return;
    }

    for (const [label, val] of [['El nombre', nombre], ['El apellido', apellido], ['El correo', correo]]) {
      if (HTML_REGEX.test(val)) {
        window.mostrarNotificacion({
          tipo: 'error',
          titulo: 'Contenido no permitido',
          mensaje: `${label} no puede contener etiquetas HTML ni código ejecutable.`
        });
        return;
      }
      if (val.length > MAX_PERSONAL_LIMIT) {
        window.mostrarNotificacion({
          tipo: 'warning',
          titulo: 'Límite de caracteres alcanzado',
          mensaje: `${label} no puede superar los ${MAX_PERSONAL_LIMIT} caracteres.`
        });
        return;
      }
    }

    if (!EMAIL_REGEX.test(correo)) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Correo inválido',
        mensaje: 'Solo se permiten correos terminados en @gmail.com, @hotmail.com o @outlook.com.'
      });
      return;
    }

    // D-02: Mensajes exactos de confirmación de contraseña
    if (!password && !confirmPassword) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Contraseña obligatoria',
        mensaje: 'La contraseña es obligatoria.'
      });
      return;
    }
    if (!password) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Falta contraseña',
        mensaje: 'Debe ingresar una contraseña.'
      });
      return;
    }
    if (!confirmPassword) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Confirmación requerida',
        mensaje: 'Debe confirmar la contraseña.'
      });
      return;
    }
    if (password !== confirmPassword) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Las contraseñas no coinciden',
        mensaje: 'Las contraseñas no coinciden'
      });
      return;
    }

    // DF-02: Validar presencia de Contraseña del administrador
    if (!adminPassword) {
      window.mostrarNotificacion({
        tipo: 'auth',
        titulo: 'Autorización requerida',
        mensaje: 'Debe ingresar la contraseña del administrador para crear la cuenta.'
      });
      if (adminPasswordEl) adminPasswordEl.focus();
      return;
    }

    try {
      const res = await window.parkingAPI.users.registerPublic({
        nombre,
        apellido,
        correo,
        password,
        confirmPassword,
        adminPassword
      });

      if (res && res.exito) {
        window.mostrarNotificacion('✅ ¡Cuenta creada con éxito! Redirigiendo...');
        setTimeout(() => {
          window.location.href = 'index.html';
        }, 1500);
      } else {
        window.mostrarNotificacion({
          tipo: 'warning',
          titulo: 'Validación',
          mensaje: (res && res.mensaje) || 'No se pudo crear la cuenta.'
        });
      }
    } catch (err) {
      window.mostrarNotificacion('❌ Ocurrió un error al guardar en la base de datos.', true);
    }
  });
})();
