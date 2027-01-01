import { type RollBatch } from '@rollz/wasm-core';
import { type MessageCreateOptions } from 'discord.js';
export declare function buildRollMessage(batch: RollBatch, title: string, requestedBy: string): MessageCreateOptions;
