import {
  SlashCommandBuilder,
  Colors,
  ContainerBuilder,
  SeparatorSpacingSize,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  MessageFlags,
  AutocompleteInteraction,
  TextDisplayComponent,
  SeparatorComponent,
} from "discord.js";

import { db } from "../db.js";
import { randomUUID } from "node:crypto";

function affiliateRowBelongsToUser(value: unknown, userId: string): boolean {
  if (value && typeof value === "object" && "id" in value) {
    return String((value as { id?: unknown }).id) === userId;
  }

  return typeof value === "string"
    ? value.includes(userId)
    : String(value ?? "").includes(userId);
}

export const data = new SlashCommandBuilder()
  .setName("afiliate-punishments")
  .setDescription("Affiliation Punishments Commands")
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .addSubcommand((sub) =>
    sub
      .setName("issue")
      .setDescription("Issues an Affiliation Strike")
      .addUserOption((o) =>
        o
          .setName("user")
          .setDescription("Affiliate to strike")
          .setRequired(true),
      )
      .addStringOption((o) =>
        o
          .setName("reason")
          .setDescription("Reason for the Affiliate strike")
          .setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("fetch")
      .setDescription("Fetches the Strikes for the affiliates")
      .addUserOption((o) =>
        o
          .setName("user")
          .setDescription("User to fetch the Strikes")
          .setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("delete")
      .setDescription("Invalidate the Strike on an Affiliate")
      .addUserOption((o) =>
        o
          .setName("user")
          .setDescription("User to Invalidate Strikes")
          .setRequired(true),
      )
      .addStringOption((o) =>
        o
          .setName("strike")
          .setDescription("Strike to Invalidate")
          .setRequired(true)
          .setAutocomplete(true),
      ),
  );

export async function autocomplete(
  interaction: AutocompleteInteraction,
): Promise<void> {
  const focused = interaction.options.getFocused(true);
  const userOption = interaction.options.get("user");

  if (
    interaction.options.getSubcommand() !== "delete" ||
    focused.name !== "strike" ||
    !userOption
  ) {
    await interaction.respond([]);
    return;
  }

  let strikes: Array<{ id: string; reason: string; user: unknown }> = [];
  try {
    strikes = await db("affiliate_punishments")
      .select("id", "reason", "user")
      .whereRaw("LOWER(COALESCE(status, '')) = 'active'")
      .orderBy("issued_at", "desc")
      .limit(500);
  } catch (error) {
    console.error(
      "Failed to fetch affiliate strike autocomplete options:",
      error,
    );
    await interaction.respond([]);
    return;
  }

  await interaction.respond(
    strikes
      .filter(
        (strike) =>
          strike.id &&
          strike.reason &&
          affiliateRowBelongsToUser(strike.user, String(userOption.value)) &&
          (!focused.value.trim() ||
            String(strike.reason)
              .toLowerCase()
              .includes(String(focused.value).trim().toLowerCase())),
      )
      .slice(0, 25)
      .map((strike) => ({
        name: `ID ${String(strike.id)} — ${String(strike.reason)}`.slice(0, 100),
        value: String(strike.id),
      })),
  );
}

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const sub = interaction.options.getSubcommand();

  if (
    !interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)
  ) {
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

  if (sub === "issue") {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    if (user.id === interaction.user.id) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.Red)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent("You cannot strike yourself."),
        );

      await interaction.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
      return;
    }

    const id = randomUUID();
    const strikecontainer = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(`# You've been affiliate striked`),
      )
      .addSeparatorComponents((SeparatorComponent) =>
        SeparatorComponent.setDivider(true).setSpacing(
          SeparatorSpacingSize.Small,
        ),
      )
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          "### You can Appeal your Strike in our [Internal Affairs Department.](https://discord.gg/QbbNYuCw2W)\n",
        ),
      )
      .addSeparatorComponents((SeparatorComponent) =>
        SeparatorComponent.setDivider(true).setSpacing(
          SeparatorSpacingSize.Small,
        ),
      )
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          `Reason: \n >>> \`\`\`${reason}\`\`\` `,
        ),
      )
      .addSeparatorComponents((SeparatorComponent) =>
        SeparatorComponent.setDivider(true).setSpacing(
          SeparatorSpacingSize.Small,
        ),
      )
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          `${interaction.client.user.username} ● ${id}`,
        ),
      );
    try {
      await user.send({
        components: [strikecontainer],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (error) {
      console.error("Failed to send affiliate strike notice:", error);
    }

    await db("affiliate_punishments").insert({
      id,
      reason,
      user: user.id,
      moderator: interaction.user.id,
      status: "active",
      issued_at: new Date(),
    });
    await db("punishments").insert({
      id: id,
      user_id: user.id,
      type: "Strike",
      reason,
      issued_by: interaction.user.id,
      issued_at: new Date(),
      status: "active",
    });
    const successcontainer = new ContainerBuilder()
      .setAccentColor(Colors.DarkGreen)
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          `### Issued a Strike for <@${user?.id}>\nStrike ID : \`\`\`\ ${id}\`\`\`\ `,
        ),
      );
    await interaction.reply({
      components: [successcontainer],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });
  }
  if (sub === "fetch") {
    const user = interaction.options.getUser("user", true);
    const allStrikes = await db("affiliate_punishments")
      .select("id", "reason", "moderator", "issued_at", "status", "user")
      .orderBy("issued_at", "desc")
      .limit(500);
    const strikes = allStrikes
      .filter((strike) => affiliateRowBelongsToUser(strike.user, user.id))
      .slice(0, 16);

    if (strikes.length === 0) {
      const container = new ContainerBuilder()
        .setAccentColor(Colors.DarkGreen)
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(`No strikes found for <@${user.id}>.`),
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
        textDisplay.setContent(`## Affiliate Strikes for <@${user.id}>`),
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
      const codeBlockReason = shortReason.replace(/```/g, "'''");
      const issuedAt = new Date(String(strike.issued_at)).toLocaleDateString();
      const moderator = strike.moderator ? `<@${strike.moderator}>` : "Unknown";

      container.addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `**${index + 1}.**\n\`\`\`\n${codeBlockReason}\n\`\`\`\nID: \`${strike.id}\` • Status: ${strike.status} • Moderator: ${moderator} • Issued: ${issuedAt}`,
        ),
      );
    });

    if (strikes.length > 15) {
      container.addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent("Showing the latest 15 strikes."),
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

    const Invalidated = await db.transaction(async (trx) => {
      const strike = await trx("affiliate_punishments")
        .select("id", "user", "status")
        .where({ id: strikeId })
        .first();

      if (
        !strike ||
        !affiliateRowBelongsToUser(strike.user, user.id) ||
        String(strike.status).trim().toLowerCase() === "invalidated"
      ) {
        return false;
      }

      const updated = await trx("affiliate_punishments")
        .where({ id: strikeId })
        .update({ status: "invalidated" });

      if (!updated) return false;

      await trx("punishments")
        .where({ id: strikeId, user_id: user.id })
        .whereRaw("LOWER(COALESCE(status, '')) = 'active'")
        .update({ status: "invalidated" });

      return true;
    });

    const container = new ContainerBuilder()
      .setAccentColor(Invalidated ? Colors.Green : Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          Invalidated
            ? `Strike \`${strikeId}\` was invalidated for <@${user.id}>.`
            : "No active strike with that ID was found for the selected user.",
        ),
      );
    const invalidationcontainer = new ContainerBuilder()
    .setAccentColor(Colors.DarkGreen)
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          "# Your Affiliation Strike has been Invalidated",
        ),
      )
      .addSeparatorComponents((SeparatorComponent) =>
        SeparatorComponent.setDivider(true).setSpacing(
          SeparatorSpacingSize.Small,
        ),
      )
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          "If you believe this is a misstake contact a Moderation Team Representative.",
        ),
      )
      .addSeparatorComponents((SeparatorComponent) =>
        SeparatorComponent.setDivider(true).setSpacing(
          SeparatorSpacingSize.Small,
        ),
      )
      .addTextDisplayComponents((TextDisplayComponent) =>
        TextDisplayComponent.setContent(
          `${interaction.client.user.username} ● ${strikeId}`,
        ),
      );
      if (Invalidated) {
        try {
          await user.send({
            components: [invalidationcontainer],
            flags: MessageFlags.IsComponentsV2,
          });
        } catch (error) {
          console.error("Failed to send affiliate strike invalidation notice:", error);
        }
      }

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });
  }
}
