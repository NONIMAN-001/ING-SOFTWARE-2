# AGENTS.md — `parqueadero-js 2.0`

Electron 30 desktop app ("Parking La Primera"). Modular layered architecture with `contextIsolation: true` and `nodeIntegration: false`. Spanish UI.

## Commands

- `npm start` — run the Electron app (`src/main/main.js`).
- `npm test` — run all Jest suites (`tests/unit` and `tests/integration`).
- `npm run test:unit` — run Jest unit tests (`tests/unit`).
- `npm run test:integration` — run Jest integration/persistence tests (`tests/integration`).
- `npm run lint` — run ESLint across `src`, `tests`, `scripts`.
- `npm run build:verify` — verify packaging paths before `electron-builder`.

## Architecture & Separation of Concerns

- `src/main/` — Electron Main process (`main.js`, `window.js`, `ipc/*.js`). All IPC handlers use `ipcMain.handle` wrapped in `try/catch` and log via `logError()`.
- `src/preload/preload.js` — `contextBridge.exposeInMainWorld('parkingAPI', ...)` exposing only authorized IPC methods.
- `src/modules/` — Pure domain services (`auth`, `vehiculos`, `clientes`, `tarifas`, `usuarios`, `reportes`). No DOM or Electron UI dependencies.
- `src/database/` — `DatabaseConnection` (AES-256-GCM + `safeStorage` in `AppData\Roaming\parqueadero-js\db.json`, atomic `.tmp` writes), `migrations/migrate.js`, `backup/backupManager.js`, and `repositories/*.js`.
- `src/shared/` — Constants (`constants/index.js`), errors (`errors/AppError.js`), utils (`dateUtils.js`, `hashUtils.js`), and validators (`plateValidator.js`, `tariffValidator.js`, `accountValidator.js`).
- `src/config/appConfig.js` — AppData path resolution and seed path (`seed-db.json`).
- `src/renderer/` — Clean HTML in `pages/`, per-page controllers in `pages/scripts/`, CSS in `styles/`, and shared components (`clock.js`, `notifications.js`, `tickets.js`, `printer.js`).

## Rules & Conventions

- Never re-enable `nodeIntegration` or disable `contextIsolation` in `src/main/window.js`.
- Never store plaintext passwords in `db.json` or hardcode secrets in source files.
- Keep all user-facing messages in Spanish.
- Preserve existing visual design, navigation flows, and IPC contract names unless extending them backward-compatibly.
- Do not modify the original `../parqueadero-js` directory.
