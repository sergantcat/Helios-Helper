import {
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  ContainerBuilder,
  ChannelType,
  Colors,
  MessageFlags,
  ThumbnailBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} from "discord.js";

import { db } from "../db.js";
import { randomUUID } from "node:crypto";

export const data = new SlashCommandBuilder()
  .setName("investigation")
  .setDescription("Investigation command")
  .addSubcommand((subcommand) =>
    subcommand
      .setName("start")
      .setDescription("Start an investigation on a user")
      .addUserOption((option) =>
        option
          .setName("user")
          .setDescription("The user to investigate")
          .setRequired(true),
      )
      .addStringOption((o) =>
        o
          .setName("reason")
          .setDescription("The reason for the investigation")
          .setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("end")
      .setDescription("End an investigation on a user")
      .addUserOption((option) =>
        option
          .setName("user")
          .setDescription("The user to investigate")
          .setRequired(true),
      ),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const subcommand = interaction.options.getSubcommand();
  if (!interaction.inGuild() || !interaction.guild) {
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textdisplayComponent) =>
        textdisplayComponent.setContent(
          "This command can only be used in a server.",
        ),
      );

    await interaction.editReply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  const permissionRoleId = process.env.INVESTIGATION_PERMISSION_ROLE_ID?.trim();
  if (permissionRoleId) {
    const member = await interaction.guild.members.fetch(interaction.user.id);
    if (!member.roles.cache.has(permissionRoleId)) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textdisplayComponent) =>
          textdisplayComponent.setContent(
            "You do not have permission to start an investigation.",
          ),
        );

      await interaction.editReply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }
  }

  if (subcommand === "start") {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    const investigationId = randomUUID();
    const channelId = process.env.INVESTIGATION_CHANNEL_ID?.trim();
    const roleId = process.env.INVESTIGATION_ROLE_ID?.trim();

    if (!channelId || !roleId) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            "Investigation channel or role is not configured.",
          ),
        );

      await interaction.editReply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }
    if (interaction.user.id === user.id) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            "You cannot start an investigation on yourself.",
          ),
        );

      await interaction.editReply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }

    const channel = await interaction.guild.channels.fetch(channelId);
    if (
      !channel ||
      (channel.type !== ChannelType.GuildText &&
        channel.type !== ChannelType.GuildAnnouncement)
    ) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            "The configured investigation channel could not be found.",
          ),
        );

      await interaction.editReply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }

    const member = await interaction.guild.members.fetch(user.id);
    await member.roles.add(roleId);
    await channel.permissionOverwrites.edit(user.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
    });

    await db("investigations").insert({
      id: investigationId,
      user_id: user.id,
      reason,
      started_by: interaction.user.id,
      started_at: new Date(),
      status: "active",
    });
    await db("punishments").insert({
      id: investigationId,
      user_id: user.id,
      type: "investigation",
      reason,
      issued_by: interaction.user.id,
      issued_at: new Date(),
      status: "active",
    });
    const logcontainer = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addSectionComponents((section) =>
        section
          .addTextDisplayComponents((textDisplay) =>
            textDisplay.setContent(
              `### Investigation started for ${user.tag} by ${interaction.user.tag}.\nReason: \`\`\` ${reason}\`\`\``,
            ),
          )
          .setThumbnailAccessory((thumbnail) =>
            thumbnail.setURL(interaction.user.displayAvatarURL()),
          ),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `${interaction.client.user.username} ● ${investigationId}`,
        ),
      );

    const investigationContainer = new ContainerBuilder()

      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent("# Investigation started"),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `<@${user.id}> \nGreetings. An investigation was started by HR. Please present evidence that proves your innocence in the channel you were given access to.`,
        ),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `**Investigation ID:** ${investigationId}\n**Reason:** \`\`\` ${reason}\`\`\``,
        ),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `${interaction.client.user.username} ● ${investigationId}`,
        ),
      );

    try {
      await user.send({
        components: [investigationContainer],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (error) {
      console.error("Failed to send DM to user:", error);
      const containerer = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            "The investigation was recorded, but I couldn't send the user a DM. They still have access to the investigation channel.",
          ),
        );
      await interaction.editReply({
        components: [containerer],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }
    const logChannelId = process.env.INVESTIGATION_LOG_CHANNEL_ID?.trim();
    if (logChannelId) {
      const logChannel = await interaction.guild.channels.fetch(logChannelId);
      if (logChannel?.isTextBased()) {
        await logChannel.send({
          components: [logcontainer],
          flags: MessageFlags.IsComponentsV2,
        });
      }
    }
    const successContainer = new ContainerBuilder()
      .setAccentColor(Colors.Green)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `Investigation started for ${user.tag}; they were given the configured role and channel access.`,
        ),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `${interaction.client.user.username} ● ${investigationId}`,
        ),
      );

    await interaction.editReply({
      components: [successContainer],
      flags: MessageFlags.IsComponentsV2,
    });
  }
  if (subcommand === "end") {
    const investigationId = randomUUID();
    const user = interaction.options.getUser("user", true);

    const permissionRoleId = process.env.INVESTIGATION_PERMISSION_ROLE_ID?.trim();
    if (permissionRoleId) {
      const member = await interaction.guild.members.fetch(interaction.user.id);
      if (!member.roles.cache.has(permissionRoleId)) {
        const container = new ContainerBuilder()
          .setAccentColor(Colors.Red)
          .addTextDisplayComponents((textDisplay) =>
            textDisplay.setContent(
              "You do not have permission to end an investigation.",
            ),
          );

        await interaction.editReply({
          components: [container],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }
    }

    const channelId = process.env.INVESTIGATION_CHANNEL_ID?.trim();
    const roleId = process.env.INVESTIGATION_ROLE_ID?.trim();

    if (!channelId || !roleId) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            "Investigation channel or role is not configured.",
          ),
        );

      await interaction.editReply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }

    const investigation = await db("investigations")
      .where({ user_id: user.id, status: "active" })
      .first()
      .update({ status: "closed" });

    if (!investigation) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            "No active investigation found for this user.",
          ),
        );
      await interaction.editReply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }

    if (roleId) {
      const member = await interaction.guild.members.fetch(user.id);
      await member.roles.remove(roleId);
    }

    if (channelId) {
      const channel = await interaction.guild.channels.fetch(channelId);
      if (
        channel &&
        (channel.type === ChannelType.GuildText ||
          channel.type === ChannelType.GuildAnnouncement)
      ) {
        await channel.permissionOverwrites.delete(user.id);
      }
    }

    const container = new ContainerBuilder()
      .setAccentColor(Colors.Green)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `Investigation for ${user.tag} has been closed.`,
        ),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `${interaction.client.user.username} ● ${investigationId}`,
        ),
      );
    const logcontainer2 = new ContainerBuilder()
      .setAccentColor(Colors.Green)
      .addSectionComponents((section) =>
        section
          .addTextDisplayComponents((textDisplay) =>
            textDisplay.setContent(
              `### **Investigation ended for ${user.tag} by ${interaction.user.tag}.**`,
            ),
          )
          .setThumbnailAccessory((thumbnail) =>
            thumbnail.setURL(interaction.user.displayAvatarURL()),
          ),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `${interaction.client.user.username} ● ${investigationId}`,
        ),
      );
    const logChannelId = process.env.INVESTIGATION_LOG_CHANNEL_ID?.trim();
    if (logChannelId) {
      const logChannel = await interaction.guild.channels.fetch(logChannelId);
      if (logChannel?.isTextBased()) {
        await logChannel.send({
          components: [logcontainer2],
          flags: MessageFlags.IsComponentsV2,
        });
      }
    }

    await interaction.editReply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
  }
}
