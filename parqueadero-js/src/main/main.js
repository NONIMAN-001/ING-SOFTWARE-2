const { app, globalShortcut, safeStorage } = require('electron');
const path = require('path');

const { resolveUserDataDir } = require('../config/appConfig');
const { setLogDirectory } = require('../shared/errors/AppError');
const { DatabaseConnection } = require('../database/connection');

const { UserRepository } = require('../database/repositories/userRepository');
const { ClientRepository } = require('../database/repositories/clientRepository');
const { RecordRepository } = require('../database/repositories/recordRepository');
const { ClosureRepository } = require('../database/repositories/closureRepository');
const { TariffRepository } = require('../database/repositories/tariffRepository');
const { ConfigRepository } = require('../database/repositories/configRepository');

const { AuthService } = require('../modules/auth/authService');
const { TariffService } = require('../modules/tarifas/tariffService');
const { ClientService } = require('../modules/clientes/clientService');
const { VehicleService } = require('../modules/vehiculos/vehicleService');
const { UserService } = require('../modules/usuarios/userService');
const { ReportService } = require('../modules/reportes/reportService');

const { createMainWindow } = require('./window');
const { registerAuthIpc } = require('./ipc/authIpc');
const { registerVehicleIpc } = require('./ipc/vehicleIpc');
const { registerTariffIpc } = require('./ipc/tariffIpc');
const { registerUserIpc } = require('./ipc/userIpc');
const { registerReportIpc } = require('./ipc/reportIpc');
const { registerSystemIpc } = require('./ipc/systemIpc');

let mainWindow = null;

function bootstrapServices() {
  const userDataDir = resolveUserDataDir(app);
  setLogDirectory(path.join(userDataDir, 'logs'));

  const connection = new DatabaseConnection({ electronApp: app, safeStorage });

  const userRepo = new UserRepository(connection);
  const clientRepo = new ClientRepository(connection);
  const recordRepo = new RecordRepository(connection);
  const closureRepo = new ClosureRepository(connection);
  const tariffRepo = new TariffRepository(connection);
  const configRepo = new ConfigRepository(connection);

  const authService = new AuthService(userRepo, configRepo);
  const tariffService = new TariffService(tariffRepo, authService, configRepo);
  const clientService = new ClientService(clientRepo);
  const vehicleService = new VehicleService(recordRepo, clientRepo, tariffService, clientService);
  const userService = new UserService(userRepo, authService);
  const reportService = new ReportService(
    recordRepo,
    clientRepo,
    closureRepo,
    tariffService,
    clientService,
    authService
  );

  return {
    authService,
    tariffService,
    clientService,
    vehicleService,
    userService,
    reportService,
    recordRepo
  };
}

function solicitarDesbloqueoProgramador() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('solicitar-clave-programador');
  }
}

app.whenReady().then(() => {
  const services = bootstrapServices();
  const getMainWindow = () => mainWindow;

  registerAuthIpc({ authService: services.authService, getMainWindow });
  registerVehicleIpc({
    vehicleService: services.vehicleService,
    clientService: services.clientService,
    tariffService: services.tariffService,
    recordRepo: services.recordRepo,
    authService: services.authService
  });
  registerTariffIpc({ tariffService: services.tariffService, authService: services.authService });
  registerUserIpc({ userService: services.userService, authService: services.authService });
  registerReportIpc({ reportService: services.reportService, authService: services.authService });
  registerSystemIpc({ getMainWindow, authService: services.authService });

  mainWindow = createMainWindow({ onRequestDevUnlock: solicitarDesbloqueoProgramador });

  globalShortcut.register('CommandOrControl+Alt+P', () => {
    solicitarDesbloqueoProgramador();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
