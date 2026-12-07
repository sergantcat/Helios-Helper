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
  .setDescription("[MG] Allows to Create a Dev Activity Check")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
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
