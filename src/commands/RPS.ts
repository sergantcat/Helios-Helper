import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Colors,
  ContainerBuilder,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";
import type {
  ButtonInteraction,
  ChatInputCommandInteraction,
} from "discord.js";

const CHOICES = {
  rock: { emoji: "🪨", beats: "scissors" },
  paper: { emoji: "📄", beats: "rock" },
  scissors: { emoji: "✂️", beats: "paper" },
} as const;

type Choice = keyof typeof CHOICES;

const CHOICE_KEYS: Choice[] = ["rock", "paper", "scissors"];
const CUSTOM_ID_PREFIX = "rps:";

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

export async function handleRpsButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const [, choiceValue, playerId] = interaction.customId.split(":");

  if (!choiceValue || !isChoice(choiceValue)) {
    await interaction.reply({
      content: "That is not a valid choice.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!playerId) {
    await interaction.reply({
      content: "This game is missing its player information.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (interaction.user.id !== playerId) {
    await interaction.reply({
      content: "Only the user who started this game can choose.",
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

  await interaction.update({
    components: [resultContainer],
    flags: MessageFlags.IsComponentsV2,
  });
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
        .setCustomId(`${CUSTOM_ID_PREFIX}${choice}:${interaction.user.id}`)
        .setLabel(choice.charAt(0).toUpperCase() + choice.slice(1))
        .setEmoji(CHOICES[choice].emoji)
        .setStyle(ButtonStyle.Primary),
    ),
  );

  try {
    await interaction.reply({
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
    });
  } catch (error) {
    console.error("Failed to send the rock, paper, scissors game:", error);
    return;
  }
}
