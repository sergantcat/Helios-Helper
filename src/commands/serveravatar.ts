import {
  SlashCommandBuilder,
  Colors,
  ContainerBuilder,
  ChatInputCommandInteraction,
  MessageFlags,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("serveravatar")
  .setDescription("Gives the current Server Avatar");

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const guild = interaction.guild;
  if (!guild) {
    await interaction.reply({
      content: "This command can only be used in a server.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const iconURL = guild.iconURL({ size: 4096 });
  const container = new ContainerBuilder()
    .setAccentColor(Colors.DarkGold)
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent("# Current Guild Avatar"),
    );

  if (iconURL) {
    container.addMediaGalleryComponents((gallery) =>
      gallery.addItems((mediaGalleryItem) => mediaGalleryItem.setURL(iconURL)),
    );
  } else {
    container.addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent("This server does not have an avatar set."),
    );
  }

  await interaction.reply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  });
}
