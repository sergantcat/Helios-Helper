import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  SlashCommandBuilder,
} from 'discord.js';
import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  ClientEvents,
  SlashCommandSubcommandsOnlyBuilder,
} from 'discord.js';

export interface Command {
  data:
    | SlashCommandBuilder
    | SlashCommandSubcommandsOnlyBuilder
    | Omit<SlashCommandBuilder, 'addSubcommand' | 'addSubcommandGroup'>;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void> | void;
  autocomplete?: (interaction: AutocompleteInteraction) => Promise<void> | void;
}

export interface BotEvent<K extends keyof ClientEvents = keyof ClientEvents> {
  name: K;
  once?: boolean;
  execute: (...args: ClientEvents[K]) => Promise<void> | void;
}


export function findFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const typescriptBasenames = new Set(
    entries
      .filter(
        (entry) =>
          entry.isFile() &&
          entry.name.toLowerCase().endsWith('.ts') &&
          !entry.name.toLowerCase().endsWith('.d.ts'),
      )
      .map((entry) =>
        path.basename(entry.name, path.extname(entry.name)).toLowerCase(),
      ),
  );

  return entries.flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return findFiles(fullPath);

    const extension = path.extname(entry.name).toLowerCase();
    const basename = path.basename(entry.name, extension).toLowerCase();
    const isValidScript =
      (extension === '.ts' && !entry.name.toLowerCase().endsWith('.d.ts')) ||
      (extension === '.js' && !typescriptBasenames.has(basename));

    return isValidScript ? [fullPath] : [];
  });
}

export async function loadCommands(dir: string): Promise<Map<string, Command>> {
  const commands = new Map<string, Command>();
  const commandFiles = new Map<string, string>();

  for (const file of findFiles(dir)) {
    const imported = await import(pathToFileURL(file).href);
    const command: Partial<Command> = imported.default ?? imported;

    if (!command?.data?.name) continue;

    if (typeof command.execute !== 'function') {
      console.warn(
        `Skipping slash command in ${file}: missing an exported execute function.`,
      );
      continue;
    }

    const name = command.data.name.toLowerCase();
    if (commands.has(name)) {
      throw new Error(
        `Duplicate slash command "${name}" in ${commandFiles.get(name)} and ${file}`,
      );
    }

    commands.set(name, command as Command);
    commandFiles.set(name, file);
  }

  return commands;
}


export async function loadEvents(dir: string): Promise<BotEvent[]> {
  const events: BotEvent[] = [];

  for (const file of findFiles(dir)) {
    const imported = await import(pathToFileURL(file).href);
    const event = (imported.default ?? imported) as Partial<BotEvent>;

    if (Boolean(event?.name) && typeof event.execute === 'function') {
      events.push(event as BotEvent);
    }
  }

  return events;
}