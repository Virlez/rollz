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

test('valid multi-roll over Discord field limit receives a complete attachment', async () => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response('1\n')));
  const { event, reply } = interaction('15x1d1;1d1');
  await handleRollCommand(event, config, store);
  const payload = reply.mock.calls[0][0];
  expect(payload.ephemeral).toBe(true);
  expect(payload.embeds[0].toJSON().title).toBe('Jet Rollz');
  expect(payload.files).toHaveLength(1);
  const text = Buffer.from(payload.files[0].attachment).toString('utf8');
  expect(text).toContain('R15 · F2');
  expect(text.match(/🏁/g)).toHaveLength(30);
});

test('saving a favorite validates the formula without spending a random draw', async () => {
  const { handleFavoriteCommand } = await import('../../packages/discord-bot/src/handlers.js');
  const { FavoritesStore } = await import('../../packages/discord-bot/src/favorites-store.js');
  const fetch = vi.fn().mockResolvedValue(new Response('3\n'));
  vi.stubGlobal('fetch', fetch);
  const favorites = new FavoritesStore(':memory:');
  const reply = vi.fn().mockResolvedValue(undefined);
  const event = {
    options: { getSubcommand: () => 'add', getString: (name: string) => name === 'name' ? 'QA' : name === 'formula' ? '1d6' : null },
    user: { id: 'tester', username: 'QA' }, guildId: 'test', reply, deferred: false, replied: false,
  } as unknown as ChatInputCommandInteraction;
  await handleFavoriteCommand(event, config, favorites, store);
  expect(await favorites.getByName('tester','QA')).toMatchObject({formula:'1d6'});
  expect(fetch).not.toHaveBeenCalled();
});

test('malformed provider response is rejected and only private fallback result is shown', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('999\n')));
  const { event, reply } = interaction('1d1');
  await handleRollCommand(event, config, store);
  const payload = reply.mock.calls[0][0];
  expect(payload.ephemeral).toBe(true);
  const [field] = payload.embeds[0].toJSON().fields;
  expect(field.value).toContain('Total: 1');
  expect(field.value).toContain('crypto');
  expect(field.value).not.toContain('999');
});

test('one extremely long formula is sent as an attachment rather than an invalid Discord embed', async () => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => {
    const count = Number(new URL(url).searchParams.get('num'));
    return new Response('1000000\n'.repeat(count));
  }));
  const { event, reply } = interaction('100d1000000');
  await handleRollCommand(event, config, store);
  const payload = reply.mock.calls[0][0];
  expect(payload.embeds[0].toJSON().title).toBe('Jet Rollz');
  expect(payload.files).toHaveLength(1);
  // Every die must survive; Discord limits individual field values to 1024 characters.
  const text = Buffer.from(payload.files[0].attachment).toString('utf8');
  expect(text).toContain('Total: 100000000');
  expect(text.match(/\*\*1000000\*\*/g)).toHaveLength(100);
});

test('slow entropy provider is not called before Discord acknowledges the slash interaction', async () => {
  const reply = vi.fn().mockResolvedValue(undefined);
  const deferReply = vi.fn(async () => { event.deferred = true; });
  const editReply = vi.fn().mockResolvedValue(undefined);
  const event = {
    options: { getString: (name: string) => name === 'formula' ? '1d6' : name === 'visibility' ? 'private' : null },
    user: { username: 'QA' }, guildId: 'test', reply, deferReply, editReply, deferred: false, replied: false,
  };
  vi.stubGlobal('fetch', vi.fn(async () => {
    expect(event.deferred).toBe(true);
    return new Response('4\n');
  }));
  await handleRollCommand(event as unknown as ChatInputCommandInteraction, config, store);
  expect(deferReply).toHaveBeenCalledWith({ ephemeral: true });
  expect(editReply.mock.calls[0][0].embeds[0].toJSON().fields[0].value).toContain('Total: 4');
  expect(reply).not.toHaveBeenCalled();
});

test.each([
  ['invocation','public',false,true,false],
  ['both','public',false,true,true],
  ['dedicated','public',true,false,true],
  ['both','private',true,true,false],
] as const)('publication mode %s with visibility %s preserves routing', async (publishMode, visibility, privateReply, invocationResult, dedicatedResult) => {
  const calls: string[] = [];
  const send = vi.fn(async () => { calls.push('send'); });
  const reply = vi.fn();
  const editReply = vi.fn(async (_payload: {embeds?: unknown}) => { calls.push('edit'); });
  const event = {
    options: { getString: (name: string) => name === 'formula' ? '1d6' : name === 'visibility' ? visibility : null },
    user: { username: 'QA' }, guildId: 'test', reply, editReply, deferred: false, replied: false, ephemeral: false,
    deferReply: vi.fn(async (options) => { event.deferred=true; event.ephemeral=options.ephemeral; }),
    client: { channels: { fetch: vi.fn().mockResolvedValue({send}) } },
  };
  vi.stubGlobal('fetch', vi.fn(async () => { expect(event.deferred).toBe(true); return new Response('3\n'); }));
  await handleRollCommand(event as unknown as ChatInputCommandInteraction, {...config,publishMode,dedicatedChannelId:'channel'}, store);
  expect(event.ephemeral).toBe(privateReply);
  expect(editReply).toHaveBeenCalledTimes(1);
  expect(Boolean(editReply.mock.calls[0][0]?.embeds)).toBe(invocationResult);
  expect(send).toHaveBeenCalledTimes(dedicatedResult ? 1 : 0);
  if (publishMode === 'dedicated' && visibility === 'public') expect(calls).toEqual(['send','edit']);
});

test('missing dedicated channel is reported before drawing a die', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  const { event, reply } = interaction('1d6','public');
  await handleRollCommand(event, {...config,publishMode:'dedicated'}, store);
  expect(fetch).not.toHaveBeenCalled();
  expect(reply.mock.calls[0][0]).toMatchObject({ephemeral:true,content:expect.stringContaining('Aucun salon dédié')});
});

test('favorite validation rejects a globally selected mode conflicting with inline advanced dice', async () => {
  const { handleFavoriteCommand } = await import('../../packages/discord-bot/src/handlers.js');
  const { FavoritesStore } = await import('../../packages/discord-bot/src/favorites-store.js');
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  const favorites = new FavoritesStore(':memory:');
  const reply = vi.fn();
  const event = {
    options: { getSubcommand: () => 'add', getString: (name: string) => name === 'name' ? 'QA' : name === 'formula' ? '1d6R1' : name==='mode' ? 'advantage' : null },
    user: { id: 'tester', username: 'QA' }, guildId: 'test', reply, deferred: false, replied: false,
  } as unknown as ChatInputCommandInteraction;
  await handleFavoriteCommand(event,config,favorites,store);
  expect(await favorites.getByName('tester','QA')).toBeNull();
  expect(reply.mock.calls[0][0]).toMatchObject({ephemeral:true,content:expect.stringContaining('conflict')});
  expect(fetch).not.toHaveBeenCalled();
});
