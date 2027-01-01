import type { ChatInputCommandInteraction, MessageCreateOptions } from 'discord.js';
import type { BotConfig, PublishMode } from './config.js';
import type { GuildConfigStore } from './guild-config-store.js';
type RollVisibility = 'public' | 'private';
type Publication = {
    mode: PublishMode;
    dedicatedChannelId?: string;
    private: boolean;
};
export declare function deferRollResponse(interaction: ChatInputCommandInteraction, config: BotConfig, guildConfigStore: GuildConfigStore, visibility: RollVisibility): Promise<Publication>;
export declare function publishResponse(interaction: ChatInputCommandInteraction, payload: MessageCreateOptions, plan: Publication): Promise<void>;
export declare function publishRollError(interaction: ChatInputCommandInteraction, message: string): Promise<void>;
export {};
