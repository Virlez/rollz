// Keep the PWA convenience API; the provider and unbiased fallback are shared.
import { createRandomNumberSource, getCryptoRandomNumbers as sharedCrypto } from '@rollz/wasm-core';
export { createRandomNumberSource, fetchFromRandomOrg } from '@rollz/wasm-core';

/** @param {number} count @param {number} sides */
export function getCryptoRandomNumbers(count, sides) {
  // The legacy PWA API treats an empty draw as a no-op.
  return count === 0 ? [] : sharedCrypto(count, sides);
}

/** @param {number} count @param {number} sides */
export async function getRandomNumbers(count, sides) {
  return createRandomNumberSource().getRandomNumbers(count, sides);
}
