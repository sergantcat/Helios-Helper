import {
  SlashCommandBuilder,
  ContainerBuilder,
  Colors,
  ChatInputCommandInteraction,
  MessageFlags,
} from "discord.js";
import { spawn } from "node:child_process";

export const data = new SlashCommandBuilder()
  .setName("update-deploy")
  .setDescription("Deploys the updated/new files from GitHub");

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const allowedIds = ["1116046775359373343"];
  if (!allowedIds.includes(interaction.user.id)) {
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          "You do not have permission to use this command.",
        ),
      );

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const result = await new Promise<{ stdout: string; stderr: string }>(
      (resolve, reject) => {
        const child = spawn("git", ["pull", "--ff-only"], {
          cwd: process.cwd(),
          windowsHide: true,
        });
        let stdout = "";
        let stderr = "";

        child.stdout.setEncoding("utf8");
        child.stderr.setEncoding("utf8");
        child.stdout.on("data", (chunk: string) => {
          stdout += chunk;
        });
        child.stderr.on("data", (chunk: string) => {
          stderr += chunk;
        });
        child.on("error", reject);
        child.on("close", (code, signal) => {
          if (code === 0) {
            resolve({ stdout, stderr });
            return;
          }

          reject(
            new Error(
              stderr.trim() ||
                `git pull exited with ${signal ? `signal ${signal}` : `code ${code}`}.`,
            ),
          );
        });
      },
    );

    const output = [result.stdout.trim(), result.stderr.trim()]
      .filter(Boolean)
      .join("\n")
      .slice(-1200);
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Green)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `Git pull completed.${output ? `\n\`\`\`\n${output}\n\`\`\`` : ""}`,
        ),
      );

    await interaction.editReply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  } catch (error) {
    console.error("Failed to pull bot updates:", error);
    const message = error instanceof Error ? error.message : String(error);
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(`Git pull failed:\n\`\`\`\n${message}\n\`\`\``),
      );

    await interaction.editReply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  }
  setTimeout(() => {
    process.exit(0);
  }, 1000);
}
