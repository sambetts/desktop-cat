// electron-builder calls these before and after packaging. Perching on windows needs active-win's native binding for the system
// being packaged for. It isn't there when building for Windows from a Mac or Linux, or if npm wasn't allowed to fetch it. The cat
// gets by without it, so nothing else would show that it's missing.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const activeWin = path.join('node_modules', 'active-win');
const cpu = (arch) => ({ 0: 'ia32', 1: 'x64', 3: 'arm64' })[arch];
const binding = (arch) => path.join(activeWin, 'lib', 'binding', `napi-6-win32-unknown-${cpu(arch)}`, 'node-active-win.node');
const need = (file) => { if (!fs.existsSync(file)) throw new Error(`The cat couldn't perch on windows without ${file}`); };

// Only Windows uses it: a Mac runs a program that comes with active-win, and Linux needs neither.
exports.beforePack = async ({ electronPlatformName: platform, arch }) => {
  if (platform !== 'win32') return;
  const root = path.join(__dirname, '..'), file = path.join(root, binding(arch));
  if (!fs.existsSync(file)) {
    execFileSync(process.execPath, [path.join(root, 'node_modules', '@mapbox', 'node-pre-gyp', 'bin', 'node-pre-gyp'), 'install', '--directory', path.join(root, activeWin),
      '--target_platform=win32', `--target_arch=${cpu(arch)}`, '--target_libc=unknown'], { stdio: 'inherit' });
  }
  need(file);
};
exports.afterPack = async ({ electronPlatformName: platform, arch, appOutDir }) => {
  if (platform === 'win32') need(path.join(appOutDir, 'resources', 'app.asar.unpacked', binding(arch)));
};
