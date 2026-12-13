import { Events } from "discord.js";
import type { Message } from "discord.js";

export const name = Events.MessageCreate;

export async function execute(message: Message): Promise<void> {
  if (message.author.bot) return;
  if (!message.mentions.users.has(message.client.user.id)) return;

  await message.reply("Hello how can i help?");
}
