import type { ChatInputCommandInteraction, MessageCreateOptions } from 'discord.js';
import type { BotConfig, PublishMode } from './config.js';
import type { GuildConfigStore } from './guild-config-store.js';

type RollVisibility = 'public' | 'private';

async function resolveDedicatedChannel(interaction: ChatInputCommandInteraction, channelId: string) {
  const channel = await interaction.client.channels.fetch(channelId);
  if (!channel || !('send' in channel)) {
    return null;
  }
  return channel;
}

async function resolveConfiguredDedicatedChannelId(
  interaction: ChatInputCommandInteraction,
  config: BotConfig,
  guildConfigStore: GuildConfigStore,
): Promise<string | undefined> {
  if (!interaction.guildId) {
    return config.dedicatedChannelId;
  }

  const guildConfig = await guildConfigStore.get(interaction.guildId);
  return guildConfig?.dedicatedChannelId ?? config.dedicatedChannelId;
}

async function resolveConfiguredPublishMode(
  interaction: ChatInputCommandInteraction,
  config: BotConfig,
  guildConfigStore: GuildConfigStore,
): Promise<PublishMode> {
  if (!interaction.guildId) {
    return config.publishMode;
  }

  const guildConfig = await guildConfigStore.get(interaction.guildId);
  return guildConfig?.publishMode ?? config.publishMode;
}

type Publication = { mode: PublishMode; dedicatedChannelId?: string; private: boolean };

export async function deferRollResponse(
  interaction: ChatInputCommandInteraction,
  config: BotConfig,
  guildConfigStore: GuildConfigStore,
  visibility: RollVisibility,
): Promise<Publication> {
  const mode = visibility === 'private' ? 'invocation' : await resolveConfiguredPublishMode(interaction, config, guildConfigStore);
  const dedicatedChannelId = mode === 'dedicated' || mode === 'both'
    ? await resolveConfiguredDedicatedChannelId(interaction, config, guildConfigStore)
    : undefined;
  if ((mode === 'dedicated' || mode === 'both') && !dedicatedChannelId) {
    throw new Error('Aucun salon dédié n’est configuré pour ce serveur. Un administrateur doit utiliser /rollz set-channel.');
  }
  const plan = { mode, dedicatedChannelId, private: visibility === 'private' || mode === 'dedicated' };
  await interaction.deferReply({ ephemeral: plan.private });
  return plan;
}

export async function publishResponse(
  interaction: ChatInputCommandInteraction,
  payload: MessageCreateOptions,
  plan: Publication,
): Promise<void> {
  if (plan.mode === 'invocation' || plan.mode === 'both') {
    await interaction.editReply({ embeds: payload.embeds, files: payload.files, content: payload.content });
  }
  if (plan.dedicatedChannelId) {
    const channel = await resolveDedicatedChannel(interaction, plan.dedicatedChannelId);
    if (!channel) throw new Error("Le salon dédié est inaccessible ou n'est pas un salon textuel.");
    await channel.send(payload);
    if (plan.mode === 'dedicated') await interaction.editReply({ content: 'Jet publié dans le salon dédié.' });
  }
}

export async function publishRollError(interaction: ChatInputCommandInteraction, message: string): Promise<void> {
  if (interaction.replied) {
    await interaction.followUp({ content: message, ephemeral: true });
  } else if (interaction.deferred) {
    if (interaction.ephemeral) await interaction.editReply({ content: message });
    else {
      await interaction.deleteReply();
      await interaction.followUp({ content: message, ephemeral: true });
    }
  } else {
    await interaction.reply({ content: message, ephemeral: true });
  }
}
