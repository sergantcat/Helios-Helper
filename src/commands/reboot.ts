import {
  ChatInputCommandInteraction,
  ContainerBuilder,
  Colors,
  PermissionFlagsBits,
  SlashCommandBuilder,
  MessageFlags,
} from "discord.js";
import { randomUUID } from "node:crypto";

export const data = new SlashCommandBuilder()
  .setName("reboot")
  .setDescription("Restart the bot");

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((text) =>
        text.setContent(
          "## Permission denied\nAdministrator permissions are required to use this command.",
        ),
      );

    await interaction.reply({
      components: [container],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
    });
    return;
  }

  const rebootId = randomUUID();
  const container = new ContainerBuilder()
    .setAccentColor(Colors.Red)
    .addTextDisplayComponents((text) =>
      text.setContent(
        `## Reboot initiated\nThe bot will restart shortly.\n\nReboot ID: \`${rebootId}\``,
      ),
    );

  await interaction.reply({
    components: [container],
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });

  setTimeout(() => {
    process.exit(0);
  }, 1000);
}