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
