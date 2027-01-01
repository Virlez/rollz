import { test, expect, vi } from 'vitest';
import type { ChatInputCommandInteraction } from 'discord.js';
import { handleRollCommand } from '../../packages/discord-bot/src/handlers.js';
import type { BotConfig } from '../../packages/discord-bot/src/config.js';
import type { GuildConfigStore } from '../../packages/discord-bot/src/guild-config-store.js';

const config: BotConfig = {
  token: 'test', applicationId: 'test', publishMode: 'invocation', favoritesFilePath: ':memory:',
  limits: { maxRepeatCount: 20, maxFormulasPerRequest: 10, maxDicePerFormula: 100, maxInputLength: 500 },
};
const store = { get: vi.fn().mockResolvedValue(null) } as unknown as GuildConfigStore;
function interaction(formula: string, visibility = 'private') {
  const reply = vi.fn().mockResolvedValue(undefined);
  const event = {
    options: { getString: (name: string) => name === 'formula' ? formula : name === 'visibility' ? visibility : null },
    user: { username: 'QA' }, guildId: 'test', reply, deferred: false, replied: false, ephemeral: false,
    deferReply: vi.fn(async (options) => { Object.assign(event, { deferred: true, ephemeral: options.ephemeral }); }),
    editReply: vi.fn(async (payload) => { await reply({ ...payload, ephemeral: event.ephemeral }); }),
  } as unknown as ChatInputCommandInteraction;
  return { event, reply };
}

test('slash command identifies fallback only on the affected execution', async () => {
  vi.stubGlobal('fetch', vi.fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(new Response('5\n')));
  const { event, reply } = interaction('1d1;1d6');
  await handleRollCommand(event, config, store);
  const payload = reply.mock.calls[0][0];
  expect(payload.ephemeral).toBe(true);
  const fields = payload.embeds[0].toJSON().fields;
  expect(fields[0].value).toContain('crypto');
  expect(fields[0].value).toContain('🏁 **1**');
  expect(fields[1].value).toContain('🏁 **5**');
  expect(fields[1].value).not.toContain('crypto');
});

test('slash command rejects invalid formula without contacting RANDOM.ORG', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  const { event, reply } = interaction('1d0');
  await handleRollCommand(event, config, store);
  expect(fetch).not.toHaveBeenCalled();
  expect(reply.mock.calls[0][0]).toMatchObject({ ephemeral: true, content: expect.any(String) });
});

