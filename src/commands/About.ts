import {
  SlashCommandBuilder,
  ContainerBuilder,
  Colors,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ChatInputCommandInteraction,
  TextDisplayBuilder,
  TextDisplayComponent,
  MessageFlags,
  SeparatorComponent,
} from "discord.js";

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const lock = JSON.parse(
  readFileSync(new URL("../../package-lock.json", import.meta.url), "utf8"),
);
const projectVersion =
  JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
  ).version ?? "unknown";

const packageVersion = (name: string): string =>
  lock.packages[`node_modules/${name}`]?.version ?? "unknown";

const repositoryVersion = (): string => {
  try {
    return execFileSync("git", ["describe", "--tags", "--always"], {
      cwd: process.cwd(),
      encoding: "utf8",
    }).trim();
  } catch (error) {
    console.error("Unable to read repository version:", error);
    return "unavailable";
  }
};

export const data = new SlashCommandBuilder()
  .setName("info")
  .setDescription("Displays Information About the Bot");

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const containter = new ContainerBuilder()
    .setAccentColor(Colors.Red)
    .addTextDisplayComponents((TextDisplayComponent) =>
      TextDisplayComponent.setContent(
        `# Helios Helper Information`,
      ),
    )
    .addSeparatorComponents((SeparatorComponent) =>
      SeparatorComponent.setDivider(true).setSpacing(
        SeparatorSpacingSize.Small,
      ),
    )
    .addTextDisplayComponents((TextDisplayComponent) =>
      TextDisplayComponent.setContent(
        `### discord.js Version: ${packageVersion("discord.js")}\n
### Postgres Version: ${packageVersion("pg")}\n
### TypeScript Version: ${packageVersion("typescript")}\n
### dotenv Version ${packageVersion("dotenv")}\n
### Commit ID: ${repositoryVersion()}\n
### Version: ${projectVersion}`      ),
    )
    .addSeparatorComponents((SeparatorComponent) =>
      SeparatorComponent.setDivider(true).setSpacing(
        SeparatorSpacingSize.Small,
      ),
    );

  await interaction.reply({
    components: [containter],
    flags: MessageFlags.IsComponentsV2,
  });
}
