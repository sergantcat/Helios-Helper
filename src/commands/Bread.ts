import {
  SlashCommandBuilder,
  ContainerBuilder,
  Colors,
  ChatInputCommandInteraction,
  TextDisplayComponent,
  MessageFlags,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("bread")
  .setDescription("Bread");

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const container = new ContainerBuilder().addTextDisplayComponents(
    (TextDisplayComponent) =>
      TextDisplayComponent.setContent(`🍞 Bread <@${interaction.user.id}>`),
  );
  await interaction.reply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  });
}
