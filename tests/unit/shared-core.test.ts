import { expect, test } from 'vitest';
import * as shared from '@rollz/wasm-core';
import * as parser from '../../app/js/parser.js';
import * as engine from '../../app/js/engine.js';
import * as random from '../../app/js/random.js';

test('PWA uses the published WASM parser and random source rather than parallel implementations', () => {
  expect(parser.parseRollRequest).toBe(shared.parseRollRequest);
  expect(parser.parseFormula).toBe(shared.parseFormula);
  expect(parser.describeRollRequest).toBe(shared.describeRollRequest);
  expect(random.fetchFromRandomOrg).toBe(shared.fetchFromRandomOrg);
  expect(random.createRandomNumberSource).toBe(shared.createRandomNumberSource);
});

test('PWA evaluator preserves the published WASM calculation with null modifier slots', async () => {
  const tokens = shared.parseFormula('2d6+3');
  const drawNumbers = async () => [2, 5];
  const expected = await shared.evaluateTokens(tokens, { drawNumbers });
  expect(expected.total).toBe(10);
  expect(await engine.evaluateTokens(tokens, { drawNumbers })).toEqual({
    ...expected, tokenResults: expected.tokenResults.map(value => value ?? null),
  });
});

test('missing options preserve the shared diagnostic rather than throwing an unrelated TypeError', async () => {
  await expect(engine.evaluateTokens(shared.parseFormula('1d6'), undefined as never))
    .rejects.toThrow('evaluateTokens requires a drawNumbers option');
});

test('a validation error raised by the shared engine is not mistaken for a provider failure', async () => {
  const tokens = [{ type: 'dice' as const, count: 0, sides: 6, raw: '0d6' }];
  let calls = 0;
  const drawNumbers = async () => { calls += 1; throw new Error('must not draw'); };
  let caught: unknown;
  try { await engine.evaluateTokens(tokens, { drawNumbers }); } catch (error) { caught = error; }
  expect(calls).toBe(0);
  expect(caught).toBeInstanceOf(Error);
  expect((caught as Error).message).toContain('Invalid dice token');
});

test.each([
  ['1000x100d6', true], ['1001x1d6', false], ['10000d6', true], ['10001d6', false],
  ['1000x101d6', false], [Array(100).fill('1d6').join(';'), true], [Array(101).fill('1d6').join(';'), false],
  [' '.repeat(19997) + '1d6', true], [' '.repeat(19998) + '1d6', false],
] as const)('PWA safety policy rejects only out-of-bound requests (%j)', (raw, expected) => {
  expect(parser.isWithinRequestLimits(raw, shared.parseRollRequest(raw)!)).toBe(expected);
});
