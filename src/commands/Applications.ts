// Website api to close the apps
import {
  SlashCommandBuilder,
  ContainerBuilder,
  Colors,
  ChatInputCommandInteraction,
  SlashCommandSubcommandBuilder,
} from "discord.js";
import { get } from "node:http";

export const data = new SlashCommandBuilder()
  .setName("app")
  .setDescription("Application command interaction")
  .addSubcommand((subcommand) =>
    subcommand
      .setName("close")
      .setDescription("Close the application")
      .addStringOption((option) =>
        option
          .setName("app_name")
          .setDescription("The name of the application to close")
          .setRequired(true)

          .addChoices(
            { name: "Moderator Application", value: "safety" },
            { name: "Developer Application", value: "developer" },
          ),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("open")
      .setDescription("Open the application")
      .addStringOption((option) =>
        option
          .setName("app_name")
          .setDescription("The name of the application to open")
          .setRequired(true)

          .addChoices(
            { name: "Moderator Application", value: "safety" },
            { name: "Developer Application", value: "developer" },
          ),
      ),
  );
