(function () {
  const MAX_INTENTOS_FALLIDOS = 5;
  const PENALIZACION_MS = 30000;
  let lockoutTimer = null;

  window.iniciarReloj('fechaActual', 'horaActual');

  function setFormularioBloqueado(bloqueado) {
    const usuarioEl = document.getElementById('usuario');
    const passwordEl = document.getElementById('password');
    const btnSubmit = document.querySelector('#loginForm .btn-submit');
    const banner = document.getElementById('loginLockoutBanner');

    if (usuarioEl) usuarioEl.disabled = bloqueado;
    if (passwordEl) passwordEl.disabled = bloqueado;
    if (btnSubmit) btnSubmit.disabled = bloqueado;
    if (banner) banner.style.display = bloqueado ? 'block' : 'none';
  }

  function iniciarBloqueoLogin(hastaTimestamp) {
    if (lockoutTimer) {
      clearInterval(lockoutTimer);
      lockoutTimer = null;
    }

    const countdownEl = document.getElementById('lockoutCountdown');
    setFormularioBloqueado(true);

    const actualizarContador = () => {
      const restanteMs = hastaTimestamp - Date.now();
      if (restanteMs <= 0) {
        clearInterval(lockoutTimer);
        lockoutTimer = null;
        localStorage.removeItem('loginLockoutUntil');
        localStorage.removeItem('loginFailedAttempts');
        setFormularioBloqueado(false);
        return;
      }
      if (countdownEl) countdownEl.textContent = String(Math.ceil(restanteMs / 1000));
    };

    actualizarContador();
    lockoutTimer = setInterval(actualizarContador, 250);
  }

  // Verificar bloqueo persistente al cargar
  const hastaStr = localStorage.getItem('loginLockoutUntil');
  if (hastaStr) {
    const hasta = Number(hastaStr);
    if (!Number.isNaN(hasta) && Date.now() < hasta) {
      iniciarBloqueoLogin(hasta);
    } else {
      localStorage.removeItem('loginLockoutUntil');
      localStorage.removeItem('loginFailedAttempts');
    }
  }

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const lockStr = localStorage.getItem('loginLockoutUntil');
    if (lockStr && Date.now() < Number(lockStr)) {
      iniciarBloqueoLogin(Number(lockStr));
      return;
    }

    const usuarioInput = document.getElementById('usuario').value.trim();
    const passwordInput = document.getElementById('password').value.trim();

    try {
      const resultadoAuth = await window.parkingAPI.auth.login(usuarioInput, passwordInput);

      if (resultadoAuth && resultadoAuth.ok) {
        localStorage.removeItem('loginFailedAttempts');
        localStorage.removeItem('loginLockoutUntil');
        const usuarioSesion = {
          usuario: resultadoAuth.usuario,
          nombre: resultadoAuth.nombre,
          rol: resultadoAuth.rol || 'usuario'
        };
        localStorage.setItem('usuarioActivo', JSON.stringify(usuarioSesion));
        window.mostrarNotificacion({
          tipo: 'success',
          titulo: 'Bienvenido al sistema',
          mensaje: `Sesión iniciada con éxito como ${usuarioSesion.nombre || usuarioSesion.usuario}.`
        });
        setTimeout(() => {
          window.location.href = 'menu.html';
        }, 1000);
      } else {
        const intentosPrevios = parseInt(localStorage.getItem('loginFailedAttempts') || '0', 10) || 0;
        const intentosActuales = intentosPrevios + 1;
        localStorage.setItem('loginFailedAttempts', String(intentosActuales));

        if (intentosActuales > MAX_INTENTOS_FALLIDOS) {
          const hasta = Date.now() + PENALIZACION_MS;
          localStorage.setItem('loginLockoutUntil', String(hasta));
          window.mostrarNotificacion({
            tipo: 'auth',
            titulo: 'Intentos agotados',
            mensaje: 'Has superado el límite de intentos fallidos. Formulario bloqueado durante 30 segundos.'
          });
          iniciarBloqueoLogin(hasta);
        } else {
          window.mostrarNotificacion({
            tipo: 'auth',
            titulo: 'Credenciales inválidas',
            mensaje: (resultadoAuth && resultadoAuth.mensaje) || 'Usuario o contraseña incorrectos. Verifique sus credenciales.'
          });
        }
      }
    } catch (err) {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Error de conexión',
        mensaje: 'No se pudo validar el inicio de sesión.'
      });
    }
  });
})();
