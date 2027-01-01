import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'node_modules/@rollz/wasm-core');
const dest = join(root, 'app/vendor/rollz-core');
const manifest = JSON.parse(await readFile(join(source, 'package.json'), 'utf8'));
if (manifest.name !== '@rollz/core' || manifest.version !== '0.1.0') throw new Error('Unexpected shared Rollz Core version');
await rm(dest, { recursive: true, force: true });
await mkdir(join(dest, 'js'), { recursive: true });
await mkdir(join(dest, 'pkg'), { recursive: true });
for (const file of ['js/adapter.mjs', 'js/browser.mjs', 'pkg/rollz_core.js', 'pkg/rollz_core_bg.wasm', 'LICENSE']) {
  await cp(join(source, file), join(dest, file));
}
console.log(`Prepared Rollz Core ${manifest.version} for PWA`);
