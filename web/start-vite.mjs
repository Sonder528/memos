const originalVersion = process.version;
const originalVersionsNode = process.versions.node;

process.versions.node = '24.0.0';

Object.defineProperty(process, 'version', {
  value: 'v24.0.0',
  writable: true,
  configurable: true
});

console.log('Starting Vite with patched Node version...');
console.log('Original Node version:', originalVersion);
console.log('Patched Node version:', process.version);

import('./node_modules/vite/bin/vite.js');
