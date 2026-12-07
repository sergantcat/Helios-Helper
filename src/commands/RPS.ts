import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Colors,
  ComponentType,
  ContainerBuilder,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";
import type { ChatInputCommandInteraction } from "discord.js";

const CHOICES = {
  rock: { emoji: "🪨", beats: "scissors" },
  paper: { emoji: "📄", beats: "rock" },
  scissors: { emoji: "✂️", beats: "paper" },
} as const;

type Choice = keyof typeof CHOICES;

const CHOICE_KEYS: Choice[] = ["rock", "paper", "scissors"];
const CUSTOM_ID_PREFIX = "rps_";

function isChoice(value: string): value is Choice {
  return Object.hasOwn(CHOICES, value);
}

function getRandomChoice(): Choice {
  const choice = CHOICE_KEYS[Math.floor(Math.random() * CHOICE_KEYS.length)];
  if (!choice) {
    throw new Error("Rock, paper, scissors has no available choices.");
  }
  return choice;
}

export const data = new SlashCommandBuilder()
  .setName("rps")
  .setDescription("Play rock, paper, scissors against the bot");

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const buttonRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    ...CHOICE_KEYS.map((choice) =>
      new ButtonBuilder()
        .setCustomId(`${CUSTOM_ID_PREFIX}${choice}`)
        .setLabel(choice.charAt(0).toUpperCase() + choice.slice(1))
        .setEmoji(CHOICES[choice].emoji)
        .setStyle(ButtonStyle.Primary),
    ),
  );

  const response = await interaction.reply({
    components: [
      new ContainerBuilder()
        .setAccentColor(0x5865f2)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            "### Rock, Paper, Scissors\nChoose your weapon!",
          ),
        )
        .addActionRowComponents(buttonRow),
    ],
    flags: MessageFlags.IsComponentsV2,
    withResponse: true,
  });

  const message =
    response.resource?.message ?? (await interaction.fetchReply());
  const collector = message.createMessageComponentCollector({
    componentType: ComponentType.Button,
    filter: (buttonInteraction) =>
      buttonInteraction.user.id === interaction.user.id,
    time: 15_000,
    max: 1,
  });

  collector.on("collect", async (buttonInteraction) => {
    const choiceValue = buttonInteraction.customId.slice(
      CUSTOM_ID_PREFIX.length,
    );
    if (!isChoice(choiceValue)) {
      await buttonInteraction.reply({
        content: "That is not a valid choice.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const botChoice = getRandomChoice();
    const result =
      choiceValue === botChoice
        ? "It's a tie!"
        : CHOICES[choiceValue].beats === botChoice
          ? "You win! 🎉"
          : "You lose! 😢";
    const color =
      result === "You win! 🎉"
        ? Colors.Green
        : result === "You lose! 😢"
          ? Colors.Red
          : Colors.Yellow;

    const resultContainer = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `### Rock, Paper, Scissors\n**${result}**\n\n**You:** ${CHOICES[choiceValue].emoji} ${choiceValue}\n**Bot:** ${CHOICES[botChoice].emoji} ${botChoice}`,
        ),
      );

    try {
      await buttonInteraction.update({
        components: [resultContainer],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (error) {
      console.error("Failed to update the rock, paper, scissors result:", error);
      if (!buttonInteraction.replied && !buttonInteraction.deferred) {
        await buttonInteraction.reply({
          content: "The game result could not be displayed.",
          flags: MessageFlags.Ephemeral,
        });
      }
    }
  });

  collector.on("end", async (collected) => {
    if (collected.size > 0) return;

    try {
      await interaction.editReply({
        components: [
          new ContainerBuilder()
            .setAccentColor(Colors.Yellow)
            .addTextDisplayComponents((textDisplay) =>
              textDisplay.setContent(
                "### Rock, Paper, Scissors\n⏱️ You didn't choose in time!",
              ),
            ),
        ],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (error) {
      console.error("Failed to update the timed-out rock, paper, scissors game:", error);
    }
  });
}
