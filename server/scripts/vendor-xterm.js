#!/usr/bin/env node
// Copy xterm.js UMD builds from node_modules to web/vendor/
const fs = require('fs');
const path = require('path');

const copies = [
  {
    src: 'node_modules/xterm/lib/xterm.js',
    dst: 'web/vendor/xterm/xterm.js',
  },
  {
    src: 'node_modules/xterm/css/xterm.css',
    dst: 'web/vendor/xterm/xterm.css',
  },
  {
    src: 'node_modules/xterm-addon-fit/lib/xterm-addon-fit.js',
    dst: 'web/vendor/xterm-addon-fit/xterm-addon-fit.js',
  },
  {
    src: 'node_modules/xterm-addon-webgl/lib/xterm-addon-webgl.js',
    dst: 'web/vendor/xterm-addon-webgl/xterm-addon-webgl.js',
  },
];

for (const { src, dst } of copies) {
  const srcPath = path.resolve(__dirname, '..', src);
  const dstPath = path.resolve(__dirname, '..', dst);

  if (!fs.existsSync(srcPath)) {
    console.warn(`Source not found: ${srcPath}`);
    continue;
  }

  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
  console.log(`Copied: ${src} -> ${dst}`);
}

console.log('Done vendoring xterm.js');
