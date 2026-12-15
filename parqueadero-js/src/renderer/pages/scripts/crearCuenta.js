(function () {
  const MAX_CHAR_LIMIT = 50;
  const CAMPOS_CUENTA = ['nombre', 'apellido', 'correo', 'password', 'confirm_password', 'admin_password'];
  const EMAIL_REGEX = /^[^\s@<>"'`]+@(gmail|hotmail|outlook)\.com$/i;
  const NOMBRE_REGEX = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]*$/;

  window.iniciarReloj('fechaActual', 'horaActual');

  function aviso(titulo, mensaje, tipo = 'warning') {
    window.mostrarNotificacion({ tipo, titulo, mensaje });
  }

  CAMPOS_CUENTA.forEach((id) => {
    const inputEl = document.getElementById(id);
    if (!inputEl) return;
    inputEl.setAttribute('maxlength', String(MAX_CHAR_LIMIT));
    inputEl.addEventListener('input', () => {
      if (inputEl.value.length >= MAX_CHAR_LIMIT) {
        inputEl.value = inputEl.value.slice(0, MAX_CHAR_LIMIT);
        aviso('Límite de caracteres alcanzado', `Máximo ${MAX_CHAR_LIMIT} caracteres por campo.`);
      }
    });
  });

  document.getElementById('btnCrearCuenta').addEventListener('click', async () => {
    const valores = {};
    CAMPOS_CUENTA.forEach((id) => {
      valores[id] = document.getElementById(id).value;
    });

    if (CAMPOS_CUENTA.some((id) => valores[id].length > MAX_CHAR_LIMIT)) {
      aviso('Límite de caracteres alcanzado', `Máximo ${MAX_CHAR_LIMIT} caracteres por campo.`);
      return;
    }

    const nombre = valores.nombre.trim();
    const apellido = valores.apellido.trim();
    const correo = valores.correo.trim();
    const password = valores.password;
    const confirmPassword = valores.confirm_password;
    const adminPassword = valores.admin_password.trim();

    if (!nombre || !apellido || !correo || !password || !confirmPassword) {
      aviso('Llenar parámetros', 'Por favor complete todos los campos obligatorios.');
      return;
    }

    // Se valida primero la coincidencia para mostrar el mensaje exacto.
    if (password !== confirmPassword) {
      aviso('Las contraseñas no coinciden', 'La contraseña y su confirmación deben ser iguales.');
      document.getElementById('confirm_password').focus();
      return;
    }

    if (!NOMBRE_REGEX.test(nombre) || !NOMBRE_REGEX.test(apellido)) {
      aviso('Nombre inválido', 'El nombre y el apellido solo pueden contener letras, espacios, puntos, guiones o apóstrofos.');
      return;
    }

    if (!EMAIL_REGEX.test(correo)) {
      aviso('Correo inválido', 'Solo se permiten correos terminados en @gmail.com, @hotmail.com o @outlook.com.');
      return;
    }

    if (!adminPassword) {
      aviso('Autorización requerida', 'Ingrese la contraseña del administrador para crear la cuenta.', 'auth');
      document.getElementById('admin_password').focus();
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
        aviso('Cuenta creada', '¡Cuenta creada con éxito! Redirigiendo...', 'success');
        setTimeout(() => {
          window.location.href = 'index.html';
        }, 1500);
      } else {
        aviso('Validación', (res && res.mensaje) || 'No se pudo crear la cuenta.');
      }
    } catch (err) {
      aviso('Error del sistema', 'Ocurrió un error al guardar en la base de datos.', 'error');
    }
  });
})();
