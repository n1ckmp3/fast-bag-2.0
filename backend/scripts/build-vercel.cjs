// Substitui dist/index.js por um bundle CJS autocontido (Express incluído),
// usado como entrypoint do serviço Express na Vercel (sem depender de node_modules).
const path = require('node:path');
const { build } = require('esbuild');

const backendRoot = path.resolve(__dirname, '..');

build({
  entryPoints: [path.join(backendRoot, 'src', 'index.ts')],
  outfile: path.join(backendRoot, 'dist', 'index.js'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  legalComments: 'none',
  footer: { js: 'module.exports = module.exports.default || module.exports;' },
  logLevel: 'info',
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
