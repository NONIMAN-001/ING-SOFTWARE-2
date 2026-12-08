const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('parkingAPI', {
  auth: {
    login: (usuario, clave) => ipcRenderer.invoke('auth:login', { usuario, clave }),
    verifyAdmin: (password) => ipcRenderer.invoke('auth:verify-admin', { password }),
    renewAdminPassword: (devPassword, newAdminPassword) =>
      ipcRenderer.invoke('auth:renew-admin-password', { devPassword, newAdminPassword }),
    unlockProgrammer: (password) => ipcRenderer.invoke('auth:unlock-programmer', { password }),
    onRequestProgrammerKey: (callback) => {
      if (typeof callback !== 'function') return;
      ipcRenderer.on('solicitar-clave-programador', () => callback());
    }
  },
  vehicles: {
    registerEntry: (payload) => ipcRenderer.invoke('vehicles:register-entry', payload),
    previewExit: (placa) => ipcRenderer.invoke('vehicles:preview-exit', { placa }),
    registerExit: (placa) => ipcRenderer.invoke('vehicles:register-exit', { placa })
  },
  tariffs: {
    getAll: () => ipcRenderer.invoke('tariffs:get-all'),
    update: (tarifas, passwordAdmin, toleranciaMinutos) =>
      ipcRenderer.invoke('tariffs:update', { tarifas, passwordAdmin, toleranciaMinutos })
  },
  users: {
    list: (filtro) => ipcRenderer.invoke('users:list', { filtro }),
    registerPublic: (datos) => ipcRenderer.invoke('users:register-public', datos),
    createAdmin: (datos) => ipcRenderer.invoke('users:create-admin', datos),
    update: (datos) => ipcRenderer.invoke('users:update', datos),
    remove: (usuario, adminPassword) => ipcRenderer.invoke('users:remove', { usuario, adminPassword })
  },
  reports: {
    getDailyIncome: () => ipcRenderer.invoke('reports:daily-income'),
    getDailySummary: () => ipcRenderer.invoke('reports:daily-summary'),
    getHistory: (tipo) => ipcRenderer.invoke('reports:get-history', { tipo }),
    updateRecord: (id, datos, adminPassword) =>
      ipcRenderer.invoke('reports:update-record', { id, datos, adminPassword }),
    deleteRecord: (id, adminPassword) =>
      ipcRenderer.invoke('reports:delete-record', { id, adminPassword }),
    clearDailyRecords: (password) => ipcRenderer.invoke('reports:clear-daily', { password }),
    registerReportIncome: () => ipcRenderer.invoke('reports:register-informe'),
    getMonthlyClosures: (mes, anio) => ipcRenderer.invoke('reports:get-monthly', { mes, anio }),
    deleteMonthlyClosures: (tipo, mes, anio, password) =>
      ipcRenderer.invoke('reports:delete-monthly', { tipo, mes, anio, password })
  },
  system: {
    getPrinters: () => ipcRenderer.invoke('system:get-printers'),
    printToDevice: (deviceName, silent = true) =>
      ipcRenderer.invoke('system:print-to-device', { deviceName, silent })
  }
});
