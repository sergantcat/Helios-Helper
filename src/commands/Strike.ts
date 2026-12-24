import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ContainerBuilder,
  SeparatorSpacingSize,
  SeparatorBuilder,
  Colors,
  MessageFlags,
  AutocompleteInteraction,
  PermissionFlagsBits,
  TextDisplayComponent,
} from "discord.js";

import { db } from "../db.js";

import { randomUUID } from "node:crypto";

export const data = new SlashCommandBuilder()
  .setName("strikes")
  .setDescription("Strike Commands")
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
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
      )
      .addStringOption((o) =>
        o
          .setName("comment")
          .setDescription("Comment For the User")
          .setRequired(false),
      ),
  );

export async function autocomplete(
  interaction: AutocompleteInteraction,
): Promise<void> {
  const focused = interaction.options.getFocused(true);
  const userOption = interaction.options.get("user");
  const strikeOption = interaction.options.getString("strike");

  if (
    interaction.options.getSubcommand() !== "delete" ||
    focused.name !== "strike" ||
    !userOption
  ) {
    await interaction.respond([]);
    return;
  }

  let strikesQuery = db("strikes(new)")
    .select("id", "reason")
    .where({
      user: String(userOption.value),
      status: "active",
    })
    .orderBy("issued_at", "desc")
    .limit(25);

  const query = focused.value.trim();
  if (query) {
    strikesQuery = strikesQuery.andWhere("reason", "ilike", `%${query}%`);
  }

  const strikes = await strikesQuery;
  await interaction.respond(
    strikes
      .filter((strike) => strike.id && strike.reason)
      .map((strike) => {
        const reason = String(strike.reason).replace(/\s+/g, " ").trim();
        return {
          name: reason.length > 100 ? `${reason.slice(0, 97)}...` : reason,
          value: String(strike.id),
        };
      }),
  );
}

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const sub = interaction.options.getSubcommand();

  const member = await interaction.guild!.members.fetch(interaction.user.id);

  if (!member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          "You do not have the required permission to use this command.",
        ),
      );

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
    return;
  }
  if (sub === "issue") {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    const StrikeId = randomUUID();
    if (interaction.user.id === user.id) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent("You cannot Strike yourself."),
        );

      await interaction.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }
    const strikecontainer = new ContainerBuilder()
      .setAccentColor(Colors.DarkRed)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent("# You have Recived a Strike"),
      )
      .addSeparatorComponents((separator) =>
        separator.setDivider(true).setSpacing(SeparatorSpacingSize.Large),
      )
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          "### You can Appeal your Strike in our [Internal Affairs Department](https://discord.gg/QbbNYuCw2W)\n",
        ),
      )
      .addSeparatorComponents((separator) =>
        separator.setDivider(true).setSpacing(SeparatorSpacingSize.Large),
      )
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(` Reason : \`\`\`${reason}\`\`\`\n`),
      )
      .addSeparatorComponents((separator) =>
        separator.setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      )
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(` ID : \`\`\`${StrikeId}\`\`\`\n`),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(`${interaction.client.user.username}`),
      );
    try {
      await user.send({
        components: [strikecontainer],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (error) {
      console.error("Failed to Send a DM Notice to the user", error);
      const containerer = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent("Failed to Send the Strike Notice."),
        );
      await interaction.editReply({
        components: [containerer],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }
    const successcontainer = new ContainerBuilder()
      .setAccentColor(Colors.DarkGreen)
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          `### Succesfully Created a Strike Record for <@${user.id}>\nStrike ID : \`\`\`\ ${StrikeId}\`\`\`\ Reason: \`\`\`\ ${reason}\`\`\`\ `,
        ),
      );
    await interaction.reply({
      components: [successcontainer],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
    await db("strikes(new)").insert({
      id: StrikeId,
      user: user.id,

      moderator: interaction.user.id,
      reason,
      issued_at: new Date(),
      status: "active",
    });
    await db("punishments").insert({
      id: StrikeId,
      user_id: user.id,
      type: "Strike",
      reason,
      issued_by: interaction.user.id,
      issued_at: new Date(),
      status: "active",
    });
  }
  if (sub === "fetch") {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const strikes = await db("strikes(new)")
      .select("id", "reason", "moderator", "issued_at", "status")
      .where({ user: user.id })
      .orderBy("issued_at", "desc")
      .limit(16);

    if (strikes.length === 0) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Grey)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(`Record Is Empty For ${user.tag}.`),
        );

      await interaction.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
      return;
    }

    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(`## Strikes Record For <@${user.id}>`),
      )
      .addSeparatorComponents((separator) => separator.setDivider(true));

    strikes.slice(0, 15).forEach((strike, index) => {
      if (index > 0) {
        container.addSeparatorComponents((separator) =>
          separator.setDivider(true),
        );
      }

      const reason = String(strike.reason ?? "No reason recorded")
        .replace(/\s+/g, " ")
        .trim();
      const shortReason =
        reason.length > 120 ? `${reason.slice(0, 117)}...` : reason;
      const issuedAt = new Date(String(strike.issued_at)).toLocaleDateString();
      const moderator = strike.moderator ? `<@${strike.moderator}>` : "Unknown";

      container.addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `**${index + 1}. \`\`\`\ ${shortReason}\`\`\`\ **\nID: \`${strike.id}\` • Status: ${strike.status} • Moderator: ${moderator} • Issued: ${issuedAt}`,
        ),
      );
    });

    if (strikes.length > 15) {
      container.addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent("Showing the latest 15 strike records."),
      );
    }

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  }
  if (sub === "delete") {
    const user = interaction.options.getUser("user", true);
    const strikeId = interaction.options.getString("strike", true);
    const comment = interaction.options.getString("comment");

    await db("strikes(new)")
      .where({
        id: strikeId,
        user: user.id,
        status: "active",
      })
      .delete();

    await db("punishments")
      .where({
        id: strikeId,
        user_id: user.id,
        status: "active",
      })
      .update({ status: "invalidated" });

    const strikeremovalcontainer = new ContainerBuilder()
      .setAccentColor(Colors.Green)
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          "# A Strike has Been Deleted From Your Record",
        ),
      )
      .addSeparatorComponents((separator) =>
        separator.setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      );
    if (comment) {
      strikeremovalcontainer.addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(` \`\`\`\ ${comment}\`\`\`\ `),
      );
    }
    strikeremovalcontainer
      .addSeparatorComponents((separator) =>
        separator.setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      )
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          `Strike ID :\`\`\`\ ${strikeId}\`\`\`\ `,
        ),
      )
      .addSeparatorComponents((separator) =>
        separator.setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      )
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(`${interaction.client.user.username}`),
      );

    const container = new ContainerBuilder()
      .setAccentColor(Colors.Green)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `### Succesfully Removed a Strike Record from the ${user}.\n Strike ID : \`\`\`\ ${strikeId}\`\`\`\ `,
        ),
      );

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });
    await user.send({
      components: [strikeremovalcontainer],
      flags: MessageFlags.IsComponentsV2,
    });
  }
}
