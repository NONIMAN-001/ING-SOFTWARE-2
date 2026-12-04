(function () {
  const MAX_CHAR_LIMIT = 100;
  const CAMPOS_CUENTA = ['nombre', 'apellido', 'correo', 'password', 'confirm_password'];
  const EMAIL_REGEX = /^[^\s@]+@(gmail|hotmail|outlook)\.com$/i;

  window.iniciarReloj('fechaActual', 'horaActual');

  CAMPOS_CUENTA.forEach((id) => {
    const inputEl = document.getElementById(id);
    if (!inputEl) return;
    inputEl.addEventListener('input', () => {
      if (inputEl.value.length > MAX_CHAR_LIMIT) {
        inputEl.value = inputEl.value.slice(0, MAX_CHAR_LIMIT);
        window.mostrarNotificacion({
          tipo: 'warning',
          titulo: 'Límite de caracteres alcanzado',
          mensaje: 'Límite de caracteres alcanzado'
        });
      }
    });
  });

  document.getElementById('btnCrearCuenta').addEventListener('click', async () => {
    const rawNombre = document.getElementById('nombre').value;
    const rawApellido = document.getElementById('apellido').value;
    const rawCorreo = document.getElementById('correo').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;

    if (
      rawNombre.length > MAX_CHAR_LIMIT ||
      rawApellido.length > MAX_CHAR_LIMIT ||
      rawCorreo.length > MAX_CHAR_LIMIT ||
      password.length > MAX_CHAR_LIMIT ||
      confirmPassword.length > MAX_CHAR_LIMIT
    ) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Límite de caracteres alcanzado',
        mensaje: 'Límite de caracteres alcanzado'
      });
      return;
    }

    const nombre = rawNombre.trim();
    const apellido = rawApellido.trim();
    const correo = rawCorreo.trim();

    if (!nombre || !apellido || !correo || !password || !confirmPassword) {
      window.mostrarNotificacion('⚠️ Por favor complete todos los campos obligatorios.', true);
      return;
    }

    if (!EMAIL_REGEX.test(correo)) {
      window.mostrarNotificacion({
        tipo: 'warning',
        titulo: 'Correo inválido',
        mensaje: 'Solo se permiten correos terminados en @gmail.com, @hotmail.com o @outlook.com.'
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

    try {
      const res = await window.parkingAPI.users.registerPublic({
        nombre,
        apellido,
        correo,
        password,
        confirmPassword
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
