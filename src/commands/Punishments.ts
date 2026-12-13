import {
  SlashCommandBuilder,
  Colors,
  ContainerBuilder,
  MessageFlags,
  ChatInputCommandInteraction,
} from "discord.js";

import { db } from "../db.js";

export const data = new SlashCommandBuilder()
  .setName("punishments")
  .setDescription("Fetch punishments")
  .addSubcommand((sub) =>
    sub
      .setName("fetch")
      .setDescription("Fetch punishments for a user")
      .addUserOption((option) =>
        option
          .setName("user")
          .setDescription("User whose punishments to fetch")
          .setRequired(false),
      ),
  );

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (interaction.options.getSubcommand() !== "fetch") {
    
    await interaction.reply({
      content: "Unknown punishments subcommand.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const user = interaction.options.getUser("user") ?? interaction.user;

  await interaction.deferReply();

  let punishments: Array<{
    id: string;
    type: string;
    reason: string | null;
    issued_by: string | null;
    issued_at: Date | string;
    status: string;
  }> = [];

  try {
    punishments = await db("punishments")
      .select("id", "type", "reason", "issued_by", "issued_at", "status")
      .where({ user_id: user.id })
      .orderBy("issued_at", "desc")
      .limit(16);
  } catch (error) {
    console.error("Failed to fetch punishments:", error);
    await interaction.editReply({
      content: "Could not fetch the punishment record. Please try again.",
    });
    return;
  }

  if (punishments.length === 0) {
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Green)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `The punishment record is empty for <@${user.id}>.`,
        ),
      );

    await interaction.editReply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
    return;
  }

  const container = new ContainerBuilder()
    .setAccentColor(Colors.Red)
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent(`## Punishments for <@${user.id}>`),
    )
    .addSeparatorComponents((separator) => separator.setDivider(true));

  punishments.slice(0, 15).forEach((punishment, index) => {
    if (index > 0) {
      container.addSeparatorComponents((separator) =>
        separator.setDivider(true),
      );
    }

    const reason = String(punishment.reason ?? "No reason recorded")
      .replace(/\s+/g, " ")
      .trim();
    const shortReason =
      reason.length > 120 ? `${reason.slice(0, 117)}...` : reason;
    const codeBlockReason = shortReason.replace(/```/g, "'''");
    const issuedAt = new Date(punishment.issued_at).toLocaleDateString();
    const moderator = punishment.issued_by
      ? `<@${punishment.issued_by}>`
      : "Unknown";
    const status =
      String(punishment.status).trim().toLowerCase() === "active"
        ? "Active"
        : "Inactive";

    container.addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent(
        `**${index + 1}. ${String(punishment.type)}**\n\`\`\`\n${codeBlockReason}\n\`\`\`\nID: \`${punishment.id}\` • Status: ${status} • Moderator: ${moderator} • Issued: ${issuedAt}`,
      ),
    );
  });

  if (punishments.length > 15) {
    container.addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent("Showing the latest 15 punishments."),
    );
  }

  await interaction.editReply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  });
}
