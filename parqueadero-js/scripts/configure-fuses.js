/**
 * Hook de configuración de Electron Fuses para empaquetado de producción (electron-builder afterPack).
 * Requiere instalar `@electron/fuses` en devDependencies al momento de generar el ejecutable definitivo.
 */
const path = require('path');

exports.default = async function configureFuses(context) {
  const { flipFuses, FuseVersion, FuseV1Options } = await import('@electron/fuses');

  const exeName = `${context.packager.appInfo.productFilename}.exe`;
  const electronBinaryPath = path.join(context.appOutDir, exeName);

  await flipFuses(electronBinaryPath, {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableCookieEncryption]: true,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.OnlyLoadAppFromAsar]: true
  });

  console.log('[Fuses] Electron Fuses aplicados correctamente en:', electronBinaryPath);
};
