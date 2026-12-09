import {
  SlashCommandBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ContainerBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ModalBuilder,
  ModalSubmitInteraction,
  TextInputBuilder,
  TextInputStyle,
  TextDisplayBuilder,
  PermissionFlagsBits,
  ChatInputCommandInteraction,
  Colors,
  TextDisplayComponent,
  SeparatorComponent,
  MessageFlags,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("applications_deploy")
  .setDescription("Deploys the Affiliation Application Container")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          "You do not have permission to use this command.",
        ),
      );

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  const applyButton = new ButtonBuilder()
    .setCustomId("affiliation:apply")
    .setLabel("Apply")
    .setStyle(ButtonStyle.Primary);

  const mainRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    applyButton,
  );

  const container = new ContainerBuilder()
    .setAccentColor(Colors.Aqua)
    .addTextDisplayComponents((TextDisplayComponent) =>
      TextDisplayComponent.setContent("# Affiliation Application Form"),
    )
    .addSeparatorComponents((SeparatorComponent) =>
      SeparatorComponent.setDivider(true).setSpacing(
        SeparatorSpacingSize.Small,
      ),
    )
    .addTextDisplayComponents((TextDisplayComponent) =>
      TextDisplayComponent.setContent(" Press the button below to apply "),
    )
    .addActionRowComponents(mainRow);

  await interaction.reply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  });
}
