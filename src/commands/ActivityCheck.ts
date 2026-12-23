import {
  SlashCommandBuilder,
  ContainerBuilder,
  Colors,
  PermissionFlagsBits,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ChatInputCommandInteraction,
  MessageFlags,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("activitycheck")
  .setDescription("Activity Check Commands")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption((o) =>
    o
      .setName("type")
      .setDescription("Type of the Activity Check")
      .addChoices(
        { name: "Developers", value: "dev" },
        { name: "Testers", value: "tester" },
        { name: "Moderation", value: "mod" },
      )
      .setRequired(true),
  );

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const type = interaction.options.getString("type");

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent(
          "You do not Have the Reequired Permission to use this Command.",
        ),
      );

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }
  if (type === "mod") {
    const activitycontainer = new ContainerBuilder()
      .setAccentColor(Colors.Yellow)
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent("# Moderation Activity Check"),
      )
      .addSeparatorComponents((separatorcomponents) =>
        separatorcomponents.setSpacing(SeparatorSpacingSize.Large),
      )
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent(
          `This is a Moderation Activity Check Created by <@${interaction.user.id}>, Please React to This message with the ✅ emoji.`,
        ),
      )
      .addSeparatorComponents((separatorcomponents) =>
        separatorcomponents.setSpacing(SeparatorSpacingSize.Large),
      )
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent(
          `${interaction.client.user.username} ● <t:${Math.floor(Date.now() / 1000)}:t> <@&1579589187538264074>`,
        ),
      );
    const channelId = process.env.ACTIVITY_CHECK_MOD_CHANNEL_ID?.trim();
    if (!channelId)
      throw new Error("ACTIVITY_CHECK_MOD_CHANNEL_ID is not configured");

    const target = await interaction.client.channels.fetch(channelId);
    if (!target?.isTextBased() || !("send" in target)) {
      throw new Error(
        "The Configured Channel was Deleted or is not Text based.",
      );
    }

    const message = await target.send({
      components: [activitycontainer],
      flags: MessageFlags.IsComponentsV2,
    });

    await message.react("✅");
    await interaction.reply({
      content: "Activity check sent.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }
  if (type === "dev") {
    const activitycontainer = new ContainerBuilder()
      .setAccentColor(Colors.Yellow)
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent("# Developer Activity Check"),
      )
      .addSeparatorComponents((separatorcomponents) =>
        separatorcomponents.setSpacing(SeparatorSpacingSize.Large),
      )
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent(
          `This is a Developer Activity Check Created by <@${interaction.user.id}>, Please React to This message with the ✅ emoji.`,
        ),
      )
      .addSeparatorComponents((separatorcomponents) =>
        separatorcomponents.setSpacing(SeparatorSpacingSize.Large),
      )
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent(
          `${interaction.client.user.username} ● <t:${Math.floor(Date.now() / 1000)}:t> <@&1579535711156047932>`,
        ),
      );
    const channelId = process.env.ACTIVITY_CHECK_CHANNEL_ID?.trim();
    if (!channelId)
      throw new Error("ACTIVITY_CHECK_CHANNEL_ID is not configured");

    const target = await interaction.client.channels.fetch(channelId);
    if (!target?.isTextBased() || !("send" in target)) {
      throw new Error(
        "The Configured Channel was Deleted or is not Text based.",
      );
    }

    const message = await target.send({
      components: [activitycontainer],
      flags: MessageFlags.IsComponentsV2,
    });

    await message.react("✅");
    await interaction.reply({
      content: "Activity check sent.",
      flags: MessageFlags.Ephemeral,
    });
  }
  if (type === "tester") {
    const activitycontainer = new ContainerBuilder()
      .setAccentColor(Colors.Yellow)
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent("# Tester Activity Check"),
      )
      .addSeparatorComponents((separatorcomponents) =>
        separatorcomponents.setSpacing(SeparatorSpacingSize.Large),
      )
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent(
          `This is a Tester Activity Check Created by <@${interaction.user.id}>, Please React to This message with the ✅ emoji.`,
        ),
      )
      .addSeparatorComponents((separatorcomponents) =>
        separatorcomponents.setSpacing(SeparatorSpacingSize.Large),
      )
      .addTextDisplayComponents((textdisplaycomponents) =>
        textdisplaycomponents.setContent(
          `${interaction.client.user.username} ● <t:${Math.floor(Date.now() / 1000)}:t> <@&1581038552857190421>`,
        ),
      );
    const channelId = process.env.ACTIVITY_CHECK_CHANNEL_TESTER_ID?.trim();
    if (!channelId)
      throw new Error("ACTIVITY_CHECK_CHANNEL_TESTER_ID is not configured");

    const target = await interaction.client.channels.fetch(channelId);
    if (!target?.isTextBased() || !("send" in target)) {
      throw new Error(
        "The Configured Channel was Deleted or is not Text based.",
      );
    }

    const message = await target.send({
      components: [activitycontainer],
      flags: MessageFlags.IsComponentsV2,
    });

    await message.react("✅");
    await interaction.reply({
      content: "Activity check sent.",
      flags: MessageFlags.Ephemeral,
    });
  }
}
