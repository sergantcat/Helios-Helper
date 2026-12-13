import {
  ActionRowBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import type { ButtonInteraction, Interaction } from "discord.js";
import { handleApplicationInteractions } from "../commands/Affiliation.js";
import { handleRpsButton } from "../commands/Rps.js";

type ButtonHandler = (interaction: ButtonInteraction) => Promise<void> | void;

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
    (interaction.isButton() &&
      (interaction.customId === "app_apply" ||
        interaction.customId.startsWith("app_accept") ||
        interaction.customId.startsWith("app_deny"))) ||
    (interaction.isModalSubmit() &&
      (interaction.customId === "app_modal" ||
        interaction.customId.startsWith("app_deny_reason_modal")))
  ) {
    await handleApplicationInteractions(interaction);
    return;
  }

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

  if (interaction.customId.startsWith("rps:")) {
    await handleRpsButton(interaction);
    return;
  }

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
