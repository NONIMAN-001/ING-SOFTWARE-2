(function () {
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
        setFormularioBloqueado(false);
        return;
      }
      if (countdownEl) countdownEl.textContent = String(Math.ceil(restanteMs / 1000));
    };

    actualizarContador();
    lockoutTimer = setInterval(actualizarContador, 250);
  }

  // Consultar bloqueo persistente en el proceso principal al cargar (no depende solo del renderer)
  (async function sincronizarBloqueoInicial() {
    try {
      const estado = await window.parkingAPI.auth.getLoginLockoutStatus();
      if (estado && estado.bloqueado && estado.lockedUntil) {
        iniciarBloqueoLogin(estado.lockedUntil);
      }
    } catch (e) {
      // Ignorar si no está disponible
    }
  })();

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const usuarioInput = document.getElementById('usuario').value.trim();
    const passwordInput = document.getElementById('password').value.trim();

    try {
      const resultadoAuth = await window.parkingAPI.auth.login(usuarioInput, passwordInput);

      if (resultadoAuth && resultadoAuth.ok) {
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
      } else if (resultadoAuth && resultadoAuth.bloqueado && resultadoAuth.lockedUntil) {
        window.mostrarNotificacion({
          tipo: 'auth',
          titulo: 'Límite de intentos alcanzado',
          mensaje: resultadoAuth.mensaje || 'Has alcanzado 5 intentos fallidos. Formulario bloqueado por 30 segundos.'
        });
        iniciarBloqueoLogin(resultadoAuth.lockedUntil);
      } else {
        window.mostrarNotificacion({
          tipo: 'auth',
          titulo: 'Credenciales inválidas',
          mensaje: (resultadoAuth && resultadoAuth.mensaje) || 'Usuario o contraseña incorrectos. Verifique sus credenciales.'
        });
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
