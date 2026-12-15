(function () {
  window.iniciarReloj('fechaActual', 'horaActual');

  const esc = (v) => window.escapeHtml(v);
  const MAX_CHARS = 50;
  let ultimaConsultaUsuarios = 0;
  const modalEditar = document.getElementById('modalEditarUsuario');
  const modalNuevo = document.getElementById('modalNuevoUsuario');

  async function renderizarTarjetasUsuarios(filtro = '') {
    const contenedor = document.getElementById('contenedorTarjetasUsuarios');
    const consultaId = ++ultimaConsultaUsuarios;

    try {
      const res = await window.parkingAPI.users.list(filtro);
      // Si el usuario siguió escribiendo, se descarta esta respuesta antigua.
      if (consultaId !== ultimaConsultaUsuarios) return;
      contenedor.innerHTML = '';
      const usuariosFiltrados = (res && res.usuarios) || [];

      if (usuariosFiltrados.length === 0) {
        contenedor.innerHTML = `
          <div class="empty-state">
            <svg width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            <h3>No se encontraron usuarios</h3>
            <p>${filtro ? 'No hay usuarios que coincidan con la búsqueda.' : 'No hay usuarios registrados actualmente.'}</p>
            <button type="button" class="btn-primary" id="btnEmptyNuevoUsuario" style="margin: 0 auto;">
              Registrar Primer Usuario
            </button>
          </div>
        `;
        const btnEmpty = document.getElementById('btnEmptyNuevoUsuario');
        if (btnEmpty) btnEmpty.addEventListener('click', abrirModalNuevo);
        return;
      }

      usuariosFiltrados.forEach((u) => {
        const nombreMostrar = u.nombre || u.usuario || 'Usuario';
        const iniciales = nombreMostrar.split(' ').filter(Boolean).map((p) => p[0]).join('').substring(0, 2).toUpperCase() || 'U';

        const tarjeta = document.createElement('div');
        tarjeta.className = 'user-card';
        tarjeta.innerHTML = `
          <div class="user-card-header">
            <div class="user-avatar-badge">
              <div class="user-avatar">${esc(iniciales)}</div>
              <div>
                <div class="user-name-title">${esc(nombreMostrar)}</div>
                <div style="font-size: 12px; color: #64748b; margin-top: 2px;">@${esc(u.usuario)}</div>
              </div>
            </div>
            <span class="user-status-pill">Activo</span>
          </div>
          <div class="user-card-body">
            <div class="user-detail-row">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span class="user-detail-label">Usuario:</span>
              <span class="user-detail-val">${esc(u.usuario)}</span>
            </div>
            <div class="user-detail-row">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
              <span class="user-detail-label">Teléfono:</span>
              <span class="user-detail-val">${esc(u.telefono || 'No registrado')}</span>
            </div>
            ${u.cedula && u.cedula !== u.usuario ? `
            <div class="user-detail-row">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"></rect><line x1="7" y1="8" x2="17" y2="8"></line><line x1="7" y1="12" x2="17" y2="12"></line></svg>
              <span class="user-detail-label">Cédula:</span>
              <span class="user-detail-val">${esc(u.cedula)}</span>
            </div>` : ''}
          </div>
          <div class="user-card-footer">
            <button type="button" class="btn-edit-user">
              <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              Editar
            </button>
          </div>
        `;
        tarjeta.querySelector('.btn-edit-user').addEventListener('click', () => abrirModalEdicion(u));
        contenedor.appendChild(tarjeta);
      });
    } catch (err) {
      window.mostrarNotificacion({ tipo: 'error', titulo: 'Error', mensaje: 'No se pudieron cargar los usuarios.' });
    }
  }

  function abrirModalEdicion(usuarioEncontrado) {
    document.getElementById('editUsuarioOriginal').value = usuarioEncontrado.usuario;
    document.getElementById('editNombre').value = usuarioEncontrado.nombre || '';
    document.getElementById('editUsuario').value = usuarioEncontrado.usuario;
    document.getElementById('editTelefono').value = usuarioEncontrado.telefono || '';
    document.getElementById('editNuevaPass').value = '';
    document.getElementById('editConfirmarPass').value = '';
    document.getElementById('editAdminPass').value = '';
    modalEditar.style.display = 'flex';
    document.getElementById('editNombre').focus();
  }

  function cerrarModalEdicion() {
    modalEditar.style.display = 'none';
  }

  document.getElementById('btnCerrarModalEdit').addEventListener('click', cerrarModalEdicion);
  document.getElementById('btnCancelarEdit').addEventListener('click', cerrarModalEdicion);

  // Límite de 50 caracteres en todos los campos de usuario.
  ['editNombre', 'editUsuario', 'editTelefono', 'editNuevaPass', 'editConfirmarPass', 'editAdminPass',
    'nuevoNombre', 'nuevoUsuario', 'nuevoTelefono', 'nuevoPassword', 'nuevoPasswordConfirm', 'nuevoAdminPass']
    .forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.setAttribute('maxlength', String(MAX_CHARS));
      el.addEventListener('input', () => {
        if (el.value.length >= MAX_CHARS) {
          el.value = el.value.slice(0, MAX_CHARS);
          window.mostrarNotificacion({
            tipo: 'warning',
            titulo: 'Límite de caracteres alcanzado',
            mensaje: `Máximo ${MAX_CHARS} caracteres por campo.`
          });
        }
      });
    });

  function avisarNoCoinciden() {
    window.mostrarNotificacion({
      tipo: 'warning',
      titulo: 'Las contraseñas no coinciden',
      mensaje: 'La contraseña y su confirmación deben ser iguales.'
    });
  }

  document.getElementById('btnGuardarEdit').addEventListener('click', async () => {
    const payload = {
      usuarioOriginal: document.getElementById('editUsuarioOriginal').value,
      nuevoNombre: document.getElementById('editNombre').value.trim(),
      nuevoUsuario: document.getElementById('editUsuario').value.trim(),
      nuevoTelefono: document.getElementById('editTelefono').value.trim(),
      nuevaPass: document.getElementById('editNuevaPass').value,
      confirmPass: document.getElementById('editConfirmarPass').value,
      adminPassword: document.getElementById('editAdminPass').value.trim()
    };

    if ((payload.nuevaPass || payload.confirmPass) && payload.nuevaPass !== payload.confirmPass) {
      avisarNoCoinciden();
      return;
    }

    const res = await window.parkingAPI.users.update(payload);
    if (res && res.exito) {
      window.mostrarNotificacion({ tipo: 'success', titulo: 'Usuario actualizado', mensaje: res.mensaje });
      cerrarModalEdicion();
      await renderizarTarjetasUsuarios(document.getElementById('buscarUsuario').value);
    } else {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Acceso denegado',
        mensaje: (res && res.mensaje) || 'No se pudieron aplicar los cambios.'
      });
    }
  });

  document.getElementById('btnEliminarUsuario').addEventListener('click', async () => {
    const usuarioOriginal = document.getElementById('editUsuarioOriginal').value;
    const adminPass = document.getElementById('editAdminPass').value.trim();

    if (!adminPass) {
      window.mostrarNotificacion({
        tipo: 'auth',
        titulo: 'Autorización requerida',
        mensaje: 'Ingrese la contraseña de administrador para eliminar el usuario.'
      });
      document.getElementById('editAdminPass').focus();
      return;
    }

    const confirmadoUser = window.mostrarConfirmacion
      ? await window.mostrarConfirmacion(
          `¿Está totalmente seguro de eliminar la cuenta de ${usuarioOriginal}? Esta acción no se puede deshacer.`,
          { titulo: 'Eliminar usuario' }
        )
      : false;
    if (!confirmadoUser) {
      return;
    }

    const res = await window.parkingAPI.users.remove(usuarioOriginal, adminPass);
    if (res && res.exito) {
      window.mostrarNotificacion({ tipo: 'success', titulo: 'Usuario eliminado', mensaje: res.mensaje });
      cerrarModalEdicion();
      await renderizarTarjetasUsuarios(document.getElementById('buscarUsuario').value);
    } else {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Acceso denegado',
        mensaje: (res && res.mensaje) || 'No se eliminó el usuario.'
      });
    }
  });

  function abrirModalNuevo() {
    document.getElementById('nuevoNombre').value = '';
    document.getElementById('nuevoUsuario').value = '';
    document.getElementById('nuevoTelefono').value = '';
    document.getElementById('nuevoPassword').value = '';
    document.getElementById('nuevoPasswordConfirm').value = '';
    document.getElementById('nuevoAdminPass').value = '';
    modalNuevo.style.display = 'flex';
    document.getElementById('nuevoNombre').focus();
  }

  function cerrarModalNuevo() {
    modalNuevo.style.display = 'none';
  }

  document.getElementById('btnAbrirNuevoUsuario').addEventListener('click', abrirModalNuevo);
  document.getElementById('btnCerrarModalNuevo').addEventListener('click', cerrarModalNuevo);
  document.getElementById('btnCancelarNuevo').addEventListener('click', cerrarModalNuevo);

  document.getElementById('btnGuardarNuevo').addEventListener('click', async () => {
    const payload = {
      nombre: document.getElementById('nuevoNombre').value.trim(),
      usuario: document.getElementById('nuevoUsuario').value.trim(),
      telefono: document.getElementById('nuevoTelefono').value.trim(),
      password: document.getElementById('nuevoPassword').value,
      confirmPassword: document.getElementById('nuevoPasswordConfirm').value,
      adminPassword: document.getElementById('nuevoAdminPass').value.trim()
    };

    if (payload.password && payload.password !== payload.confirmPassword) {
      avisarNoCoinciden();
      return;
    }

    const res = await window.parkingAPI.users.createAdmin(payload);
    if (res && res.exito) {
      window.mostrarNotificacion({ tipo: 'success', titulo: 'Usuario creado', mensaje: res.mensaje });
      cerrarModalNuevo();
      await renderizarTarjetasUsuarios(document.getElementById('buscarUsuario').value);
    } else {
      window.mostrarNotificacion({
        tipo: 'error',
        titulo: 'Error',
        mensaje: (res && res.mensaje) || 'No se pudo crear el usuario.'
      });
    }
  });

  let busquedaTimer = null;
  document.getElementById('buscarUsuario').addEventListener('input', (e) => {
    clearTimeout(busquedaTimer);
    const valor = e.target.value;
    busquedaTimer = setTimeout(() => renderizarTarjetasUsuarios(valor), 150);
  });

  document.addEventListener('DOMContentLoaded', () => renderizarTarjetasUsuarios());
})();
