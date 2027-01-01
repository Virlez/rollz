/**
 * @typedef {{
 *   type: 'dice',
 *   count: number,
 *   sides: number,
 *   raw: string,
 *   successThreshold?: number,
 *   rerollAtOrBelow?: number,
 * } | {
 *   type: 'modifier',
 *   value: number,
 *   raw: string,
 * }} Token
 */

/**
 * @typedef {{ formula: string, tokens: Token[] }} ParsedFormula
 */

/**
 * @typedef {{ repeatCount: number, formulas: ParsedFormula[] }} RollRequest
 */

/** @typedef {{ formula: string, result: import('./engine.js').RollResult }} RenderedRoll */

/**
 * @typedef {{
 *   advantageMode: 'none'|'advantage'|'disadvantage',
 *   successMode: boolean,
 * }} RollMode
 */

/**
 * @typedef {{
 *   formula: string,
 *   total: string|number,
 *   breakdown: string,
 *   timestamp: number,
 *   mode?: RollMode,
 * }} HistoryEntry
 */

// Dice parsing and description come from the versioned shared WASM core.
import { normalizeRollMode, validateRollRequest } from '@rollz/wasm-core';
export { parseFormula, parseFormulaInput, parseRollRequest, describeFormula, describeFormulaInput, describeRollRequest, analyzeFormulas, normalizeRollMode } from '@rollz/wasm-core';

/**
 * @param {Partial<HistoryEntry>} entry
 * @returns {HistoryEntry}
 */
export function normalizeHistoryEntry(entry) {
  return {
    formula: typeof entry.formula === 'string' ? entry.formula : '',
    total: typeof entry.total === 'string' || typeof entry.total === 'number' ? entry.total : '',
    breakdown: typeof entry.breakdown === 'string' ? entry.breakdown : '',
    timestamp: typeof entry.timestamp === 'number' ? entry.timestamp : Date.now(),
    mode: normalizeRollMode(entry.mode),
  };
}

// Preserve generous PWA functionality but enforce the shared engine's absolute safety bounds.
const PWA_LIMITS = Object.freeze({ maxRepeatCount: 1000, maxFormulasPerRequest: 100, maxDicePerFormula: 10000, maxInputLength: 20000 });

/** @param {string} raw @param {RollRequest} request */
export function isWithinRequestLimits(raw, request) {
  if (raw.length > PWA_LIMITS.maxInputLength) return false;
  try { validateRollRequest(request, PWA_LIMITS); return true; }
  catch { return false; }
}
