import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ContainerBuilder,
  SeparatorSpacingSize,
  SeparatorBuilder,
  Colors,
  MessageFlags,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("strikes")
  .setDescription("Strike Commands")
  .addSubcommand((sub) =>
    sub
      .setName("issue")
      .setDescription("Issues a strike on a user")
      .addUserOption((o) =>
        o.setName("user").setDescription("User to strike").setRequired(true),
      )
      .addStringOption((o) =>
        o
          .setName("reason")
          .setDescription("Reason for the Strike")
          .setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("fetch")
      .setDescription("Fetches strikes from the Database")
      .addUserOption((o) =>
        o
          .setName("user")
          .setDescription("User to Fetch the strikes")
          .setRequired(false),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("delete")
      .setDescription("Invalidates Strikes From a User")
      .addUserOption((o) =>
        o
          .setName("user")
          .setDescription("User to retrive the strikes")
          .setRequired(true),
      )
      .addStringOption((o) =>
        o
          .setName("strike")
          .setDescription("Strike to delete from the Databse")
          .setRequired(true)
          .setAutocomplete(true),
      ),
  );
