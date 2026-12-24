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
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} from "discord.js";

import { link, readFileSync } from "node:fs";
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
  const linkbutton = new ButtonBuilder()
    .setLabel("Repository")
    .setURL("https://github.com/sergantcat/Helios-Manager")
    .setStyle(ButtonStyle.Link);
  const containter = new ContainerBuilder()
    .setAccentColor(Colors.Red)
    .addTextDisplayComponents((TextDisplayComponent) =>
      TextDisplayComponent.setContent(`# Helios Manager Overview`),
    )
    .addSeparatorComponents((SeparatorComponent) =>
      SeparatorComponent.setDivider(true).setSpacing(
        SeparatorSpacingSize.Small,
      ),
    )
    .addTextDisplayComponents((TextDisplayComponent) =>
      TextDisplayComponent.setContent(
        `### discord.js Version: ${packageVersion("discord.js")}

### Postgres Version: ${packageVersion("pg")}

### TypeScript Version: ${packageVersion("typescript")}

### dotenv Version ${packageVersion("dotenv")}

### Commit ID: ${repositoryVersion()}

### Version: ${projectVersion}
`,
      ),
    )
    .addSeparatorComponents((SeparatorComponent) =>
      SeparatorComponent.setDivider(true).setSpacing(
        SeparatorSpacingSize.Small,
      ),
    )
    .addTextDisplayComponents((TextDisplayComponent) =>
      TextDisplayComponent.setContent(
        `### This Integration is Open Source, the source code can be viewed by pressing the button Below.`,
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(linkbutton),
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
