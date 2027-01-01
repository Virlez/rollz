/** @typedef {import('./parser.js').Token} Token */

/**
 * @typedef {{
 *   finalRolls: number[],
 *   originalRolls: number[],
 *   rerollMask: boolean[],
 *   successMatches: boolean[],
 *   successCount: number,
 *   bonusRolls: number[],
 *   ignored: boolean,
 *   subtotal: number,
 *   advantagePair?: [number, number],
 *   keptFirst?: number,
 *   discardedFirst?: number,
 *   restDrawn?: number[],
 * }} TokenResult
 */

/**
 * @typedef {{
 *   total: number,
 *   tokens: Token[],
 *   tokenResults: Array<TokenResult|null>,
 *   advantageMode: 'none'|'advantage'|'disadvantage',
 *   successMode: boolean,
 *   totalKind: 'total'|'successes',
 *   criticalFailure?: boolean,
 *   successBonusCount?: number,
 *   randomSource?: 'randomorg'|'crypto',
 * }} RollResult
 */

// All dice evaluation is performed by the shared Rust/WASM engine.
import { evaluateTokens as evaluateShared } from '@rollz/wasm-core';

/**
 * Preserve the existing PWA result/error contract at the WASM boundary.
 * @param {Token[]} tokens
 * @param {{ advantageMode?: 'none'|'advantage'|'disadvantage', successMode?: boolean, drawNumbers: (count:number,sides:number)=>Promise<number[]> }} options
 * @returns {Promise<RollResult>}
 */
export async function evaluateTokens(tokens, options) {
  // wasm-bindgen encodes Rust Option::None as undefined and wraps thrown values.
  // Keep the PWA's historical null slots and original provider error object.
  if (typeof options?.drawNumbers !== 'function') return evaluateShared(tokens, options);
  let providerFailed = false;
  let providerError;
  try {
    const result = await evaluateShared(tokens, {
      ...options,
      async drawNumbers(count, sides) {
        try { return await options.drawNumbers(count, sides); }
        catch (error) { providerFailed = true; providerError = error; throw error; }
      },
    });
    return { ...result, tokenResults: result.tokenResults.map(value => value ?? null) };
  } catch (error) {
    throw providerFailed ? providerError : error;
  }
}
