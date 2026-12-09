import {
  ActionRowBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import type { ButtonInteraction, Interaction } from "discord.js";

type ButtonHandler = (
  interaction: ButtonInteraction,
) => Promise<void> | void;

const AFFILIATION_MODAL_ID = "affiliation:application";

const buttonHandlers: Record<string, ButtonHandler> = {
  "affiliation:apply": async (interaction) => {
    const modal = new ModalBuilder()
      .setCustomId(AFFILIATION_MODAL_ID)
      .setTitle("Affiliation Application")
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId("organization")
            .setLabel("Group or organization name")
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(100),
        ),
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId("reason")
            .setLabel("Why do you want to affiliate?")
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMaxLength(1000),
        ),
      );

    await interaction.showModal(modal);
  },
};

export const name = Events.InteractionCreate;

export async function execute(interaction: Interaction): Promise<void> {
  if (
    interaction.isModalSubmit() &&
    interaction.customId === AFFILIATION_MODAL_ID
  ) {
    await interaction.reply({
      content:
        "Your answers were received by the bot, but they are not saved or forwarded because no submission destination is configured.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!interaction.isButton()) return;

  const handler = buttonHandlers[interaction.customId];

  if (!handler) {
    await interaction.reply({
      content: "This button is not recognized.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  try {
    await handler(interaction);
  } catch (error) {
    console.error(`Error handling button "${interaction.customId}":`, error);

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: "There was an error while handling that button.",
        flags: MessageFlags.Ephemeral,
      });
    } else {
      await interaction.reply({
        content: "There was an error while handling that button.",
        flags: MessageFlags.Ephemeral,
      });
    }
  }
}