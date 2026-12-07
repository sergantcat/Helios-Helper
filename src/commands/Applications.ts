import {
  Colors,
  ContainerBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import type { ChatInputCommandInteraction } from "discord.js";

type ApplicationKey = "developer" | "safety";
type ApplicationStatus = "open" | "close";

export const data = new SlashCommandBuilder()
  .setName("application-status")
  .setDescription("Open or close a team application status")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addStringOption((option) =>
    option
      .setName("application")
      .setDescription("Which application")
      .setRequired(true)
      .addChoices(
        { name: "Developer", value: "developer" },
        { name: "Safety Team", value: "safety" },
      ),
  )
  .addStringOption((option) =>
    option
      .setName("status")
      .setDescription("Open or close the application")
      .setRequired(true)
      .addChoices(
        { name: "Open", value: "open" },
        { name: "Closed", value: "close" },
      ),
  );

function createContainer(color: number, text: string): ContainerBuilder {
  return new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent(text),
    );
}

function getApplicationsEndpoint(): URL {
  const configuredUrl = process.env.APP_URL?.trim();
  if (!configuredUrl) {
    throw new Error("APP_URL is not configured.");
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(configuredUrl);
  } catch {
    throw new Error("APP_URL must be a valid URL.");
  }

  const isLocalhost = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(
    baseUrl.hostname,
  );
  if (
    (baseUrl.protocol !== "https:" &&
      !(baseUrl.protocol === "http:" && isLocalhost)) ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.search ||
    baseUrl.hash
  ) {
    throw new Error(
      "APP_URL must use HTTPS (HTTP is allowed only for localhost) and cannot include credentials, a query, or a fragment.",
    );
  }

  baseUrl.pathname = `${baseUrl.pathname.replace(/\/+$/, "")}/api/applications`;
  return baseUrl;
}

async function replyWithContainer(
  interaction: ChatInputCommandInteraction,
  color: number,
  text: string,
): Promise<void> {
  await interaction.editReply({
    components: [createContainer(color, text)],
    flags: MessageFlags.IsComponentsV2,
  });
}

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!interaction.inGuild() || !interaction.guild) {
    await replyWithContainer(
      interaction,
      Colors.Red,
      "This command can only be used in a server.",
    );
    return;
  }

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    await replyWithContainer(
      interaction,
      Colors.Red,
      "You do not have permission to use this command.",
    );
    return;
  }

  const applicationOption = interaction.options.getString("application", true);
  const statusOption = interaction.options.getString("status", true);

  if (
    applicationOption !== "developer" &&
    applicationOption !== "safety"
  ) {
    await replyWithContainer(
      interaction,
      Colors.Red,
      "Invalid application selection.",
    );
    return;
  }
  if (statusOption !== "open" && statusOption !== "close") {
    await replyWithContainer(
      interaction,
      Colors.Red,
      "Invalid application status.",
    );
    return;
  }

  const application: ApplicationKey = applicationOption;
  const status: ApplicationStatus = statusOption;

  let endpoint: URL;
  try {
    endpoint = getApplicationsEndpoint();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "APP_URL is invalid.";
    console.error("Application status API configuration error:", error);
    await replyWithContainer(interaction, Colors.Orange, message);
    return;
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        command: "application-status",
        action: status,
        applicationKey: application,
      }),
      signal: AbortSignal.timeout(10_000),
      redirect: "error",
    });
  } catch (error) {
    console.error("Application status request failed:", error);
    await replyWithContainer(
      interaction,
      Colors.Red,
      "Could not reach the application service. Please try again later.",
    );
    return;
  }

  if (!response.ok) {
    console.error(
      `Application status API returned HTTP ${response.status}.`,
    );
    await replyWithContainer(
      interaction,
      Colors.Red,
      `The application service rejected the update (HTTP ${response.status}).`,
    );
    return;
  }

  const label = application === "developer" ? "Developer" : "Safety Team";
  await replyWithContainer(
    interaction,
    Colors.Green,
    `✅ ${label} application is now ${status === "open" ? "open" : "closed"}.`,
  );
}