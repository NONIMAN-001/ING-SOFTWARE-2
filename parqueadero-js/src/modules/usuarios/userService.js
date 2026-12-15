const { ROLES } = require('../../shared/constants');
const { hashPassword } = require('../../shared/utils/hashUtils');
const {
  validarRegistroCuenta,
  MENSAJE_LIMITE,
  MENSAJE_NO_COINCIDEN
} = require('../../shared/validators/accountValidator');
const {
  excedeLongitud,
  validarNombrePersona,
  validarTelefono,
  validarIdentificadorUsuario
} = require('../../shared/validators/textValidator');

function normalizarBusqueda(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

function etiquetaRol(rol) {
  const r = String(rol || ROLES.CAJERO).toLowerCase();
  return r === ROLES.ADMIN || r === 'admin' ? 'administrador' : 'cajero';
}

class UserService {
  constructor(userRepo, authService) {
    this.userRepo = userRepo;
    this.authService = authService;
  }

  // El filtro busca en cualquier dato visible del usuario (nombre, usuario/correo,
  // teléfono, cédula y rol), sin distinguir mayúsculas ni tildes.
  listarUsuarios(filtro = '') {
    const lista = this.userRepo.findAll().map((u) => ({
      usuario: u.usuario,
      nombre: u.nombre,
      telefono: u.telefono || '',
      cedula: u.cedula || '',
      rol: u.rol || ROLES.CAJERO
    }));

    const terminos = normalizarBusqueda(filtro).split(/\s+/).filter(Boolean);
    if (terminos.length === 0) return lista;

    return lista.filter((u) => {
      const texto = normalizarBusqueda(
        [u.nombre, u.usuario, u.telefono, u.cedula, u.rol, etiquetaRol(u.rol)].join(' ')
      );
      return terminos.every((t) => texto.includes(t));
    });
  }

  // Crear cuenta desde la pantalla de inicio: exige la contraseña del administrador
  // para evitar que se creen usuarios innecesarios.
  crearCuentaPublica(datos = {}) {
    const validacion = validarRegistroCuenta(datos);
    if (!validacion.ok) {
      return { exito: false, mensaje: validacion.mensaje };
    }

    if (!datos.adminPassword || !String(datos.adminPassword).trim()) {
      return { exito: false, mensaje: 'Ingrese la contraseña del administrador para autorizar la creación de la cuenta.' };
    }
    if (excedeLongitud(datos.adminPassword)) {
      return { exito: false, mensaje: MENSAJE_LIMITE };
    }
    if (!this.authService.verificarPasswordAdmin(String(datos.adminPassword).trim())) {
      return { exito: false, mensaje: 'Contraseña de administrador incorrecta. No se creó la cuenta.' };
    }

    const correo = String(datos.correo).trim();
    const existente = this.userRepo.findByUsername(correo);
    if (existente) {
      return { exito: false, mensaje: 'Ya existe una cuenta registrada con este correo o usuario.' };
    }

    const nombreCompleto = `${String(datos.nombre).trim()} ${String(datos.apellido).trim()}`.replace(/\s+/g, ' ');
    const nuevoUsuario = {
      usuario: correo,
      clave: hashPassword(datos.password),
      nombre: nombreCompleto,
      rol: ROLES.CAJERO
    };

    const ok = this.userRepo.create(nuevoUsuario);
    return ok
      ? { exito: true, mensaje: '¡Cuenta creada con éxito! Redirigiendo...' }
      : { exito: false, mensaje: 'Error al guardar en la base de datos. Verifique los permisos.' };
  }

  _validarDatosUsuario({ nombre, usuario, telefono, password, confirmPassword, passwordObligatoria }) {
    if (excedeLongitud(nombre) || excedeLongitud(usuario) || excedeLongitud(telefono) ||
      excedeLongitud(password) || excedeLongitud(confirmPassword)) {
      return MENSAJE_LIMITE;
    }

    const pass = String(password || '');
    const conf = String(confirmPassword || '');

    if (!String(nombre || '').trim() || !String(usuario || '').trim() || (passwordObligatoria && !pass)) {
      return passwordObligatoria
        ? 'Nombre, usuario y contraseña son requeridos.'
        : 'El nombre y el usuario no pueden estar vacíos.';
    }
    if ((pass || conf) && pass !== conf) {
      return MENSAJE_NO_COINCIDEN;
    }

    const vNombre = validarNombrePersona(nombre, 'nombre');
    if (!vNombre.ok) return vNombre.mensaje;
    const vUsuario = validarIdentificadorUsuario(usuario);
    if (!vUsuario.ok) return vUsuario.mensaje;
    const vTel = validarTelefono(telefono, { obligatorio: false });
    if (!vTel.ok) return vTel.mensaje;

    return null;
  }

  crearUsuarioAdmin({ nombre, usuario, telefono, password, confirmPassword, adminPassword }) {
    const error = this._validarDatosUsuario({
      nombre, usuario, telefono, password, confirmPassword, passwordObligatoria: true
    });
    if (error) return { exito: false, mensaje: error };

    if (!adminPassword || !this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña de administrador incorrecta. Autorización denegada.' };
    }

    const nom = validarNombrePersona(nombre).valor;
    const usr = String(usuario).trim();
    if (this.userRepo.findByUsername(usr)) {
      return { exito: false, mensaje: 'Ya existe una cuenta con este nombre de usuario o correo.' };
    }

    const ok = this.userRepo.create({
      usuario: usr,
      nombre: nom,
      telefono: String(telefono || '').trim(),
      clave: hashPassword(String(password)),
      rol: ROLES.CAJERO
    });

    return ok
      ? { exito: true, mensaje: `Cuenta de ${nom} creada exitosamente.` }
      : { exito: false, mensaje: 'Ocurrió un error al guardar el usuario.' };
  }

  actualizarUsuario({ usuarioOriginal, nuevoNombre, nuevoUsuario, nuevoTelefono, nuevaPass, confirmPass, adminPassword }) {
    const error = this._validarDatosUsuario({
      nombre: nuevoNombre,
      usuario: nuevoUsuario,
      telefono: nuevoTelefono,
      password: nuevaPass,
      confirmPassword: confirmPass,
      passwordObligatoria: false
    });
    if (error) return { exito: false, mensaje: error };

    if (!adminPassword || !this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña de administrador incorrecta. No se aplicaron los cambios.' };
    }

    const actual = this.userRepo.findByUsername(usuarioOriginal);
    if (!actual) {
      return { exito: false, mensaje: 'No se encontró el registro original.' };
    }

    const nom = validarNombrePersona(nuevoNombre).valor;
    const usr = String(nuevoUsuario).trim();
    if (usr.toLowerCase() !== String(usuarioOriginal).toLowerCase()) {
      if (this.userRepo.findByUsername(usr)) {
        return { exito: false, mensaje: 'El nombre de usuario o correo ya está registrado.' };
      }
    }

    const campos = {
      nombre: nom,
      usuario: usr,
      telefono: String(nuevoTelefono || '').trim()
    };

    if (nuevaPass) {
      campos.clave = hashPassword(String(nuevaPass));
    }

    const ok = this.userRepo.update(actual.usuario, campos);
    return ok
      ? { exito: true, mensaje: `Los datos de ${nom} se actualizaron correctamente.` }
      : { exito: false, mensaje: 'No se pudo guardar en la base de datos.' };
  }

  eliminarUsuario(usuario, adminPassword) {
    if (!adminPassword || !this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña de administrador incorrecta. No se eliminó el usuario.' };
    }
    const sesion = this.authService.obtenerSesionActiva ? this.authService.obtenerSesionActiva() : null;
    if (sesion && sesion.usuario && sesion.usuario.toLowerCase() === String(usuario || '').toLowerCase()) {
      return { exito: false, mensaje: 'No puede eliminar su propia cuenta mientras la sesión está activa.' };
    }
    const objetivo = this.userRepo.findByUsername(usuario);
    if (!objetivo) {
      return { exito: false, mensaje: 'No se encontró el usuario a eliminar.' };
    }
    const todos = this.userRepo.findAll();
    if (todos.length <= 1) {
      return { exito: false, mensaje: 'No se puede eliminar el único usuario del sistema.' };
    }
    const esAdmin = etiquetaRol(objetivo.rol) === 'administrador';
    const adminsRestantes = todos.filter((u) => etiquetaRol(u.rol) === 'administrador' && u.usuario !== objetivo.usuario);
    if (esAdmin && adminsRestantes.length === 0) {
      return { exito: false, mensaje: 'No se puede eliminar el único administrador del sistema.' };
    }
    const ok = this.userRepo.delete(objetivo.usuario);
    return ok
      ? { exito: true, mensaje: `El usuario ${objetivo.usuario} ha sido eliminado del sistema.` }
      : { exito: false, mensaje: 'No se encontró el usuario a eliminar.' };
  }
}

module.exports = { UserService };
