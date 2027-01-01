import { readFileSync, existsSync } from 'node:fs';
import { expect, test } from 'vitest';
const root = new URL('../../', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root), 'utf8');

test('repository root contains only the compatibility redirect, not a second application', () => {
  const html = read('index.html');
  expect(html.match(/<!doctype html>/gi)).toHaveLength(1);
  expect(html).toContain("window.location.replace('./app/')");
  expect(html).not.toContain('js/app.js');
});

test('PWA imports the published random provider directly without a stale local module or cache path', () => {
  expect(existsSync(new URL('app/js/random.js', root))).toBe(false);
  expect(read('app/js/roll-service.js')).toContain("import { createRandomNumberSource } from '@rollz/wasm-core'");
  expect(read('app/sw.js')).not.toContain('./js/random.js');
});
