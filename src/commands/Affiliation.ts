// This Command is vibecoded, manual revamps are planned in the future.
import "dotenv/config";

import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Colors,
  ComponentType,
  ContainerBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SlashCommandBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThumbnailBuilder,
} from "discord.js";
import type {
  AutocompleteInteraction,
  ButtonInteraction,
  ChatInputCommandInteraction,
  Client,
  Interaction,
  Message,
  ModalSubmitInteraction,
} from "discord.js";
import { db } from "../db.js";

const reviewChannelId = process.env.REVIEW_CHANNEL_ID?.trim();
const reviewRoleId = process.env.REVIEW_ROLE_ID?.trim();
const forumChannelId = process.env.FORUM_CHANNEL_ID?.trim();

export const NEON_AFFILIATION_SQL = `
CREATE TABLE IF NOT EXISTS affiliations (
  thread_id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  starter_message_id TEXT,
  server_name TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  invite_link TEXT,
  roblox_group_link TEXT,
  icon_url TEXT,
  accent_color INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS affiliations_owner_id_idx
  ON affiliations (owner_id);

CREATE INDEX IF NOT EXISTS affiliations_guild_id_idx
  ON affiliations (guild_id);
`.trim();

const ids = {
  applyButton: "app_apply",
  applyModal: "app_modal",
  accept: "app_accept",
  deny: "app_deny",
  denyReason: "app_deny_reason",
  denyReasonModal: "app_deny_reason_modal",
} as const;

const defaultAvatar = "https://cdn.discordapp.com/embed/avatars/0.png";
const notProvided = "Not provided";

type RawComponent = {
  type: number;
  content?: string;
  components?: RawComponent[];
  accessory?: { media?: { url?: string } };
  accent_color?: number | null;
};

type CardData = {
  texts: string[];
  fields: Map<string, string>;
  iconUrl?: string;
};

type Application = {
  applicantId: string;
  serverName: string;
  memberCount: string;
  inviteLink: string;
  robloxGroupLink: string;
  reason: string;
  iconUrl: string;
};

type Affiliate = {
  serverName: string;
  ownerId: string;
  inviteLink: string;
  robloxGroupLink: string;
  iconUrl: string;
};

type Decision =
  | { kind: "accepted" }
  | { kind: "denied"; reason?: string };

type ReviewStatus =
  | { kind: "pending" }
  | Decision;

let affiliationTableReady: Promise<void> | null = null;

async function ensureAffiliationTable() {
  if (!affiliationTableReady) {
    affiliationTableReady = db.raw(NEON_AFFILIATION_SQL).then(() => undefined);
  }
  return affiliationTableReady;
}

async function saveAffiliate(
  guildId: string,
  threadId: string,
  starterMessageId: string | null,
  affiliate: Affiliate,
  accentColor: number = Colors.Green,
) {
  await ensureAffiliationTable();
  await db("affiliations")
    .insert({
      thread_id: threadId,
      guild_id: guildId,
      starter_message_id: starterMessageId,
      server_name: affiliate.serverName,
      owner_id: affiliate.ownerId,
      invite_link: affiliate.inviteLink,
      roblox_group_link: affiliate.robloxGroupLink,
      icon_url: affiliate.iconUrl,
      accent_color: accentColor,
      updated_at: db.fn.now(),
    })
    .onConflict("thread_id")
    .merge({
      guild_id: guildId,
      starter_message_id: starterMessageId,
      server_name: db.raw("EXCLUDED.server_name"),
      owner_id: db.raw("EXCLUDED.owner_id"),
      invite_link: db.raw("EXCLUDED.invite_link"),
      roblox_group_link: db.raw("EXCLUDED.roblox_group_link"),
      icon_url: db.raw("EXCLUDED.icon_url"),
      accent_color: db.raw("EXCLUDED.accent_color"),
      updated_at: db.fn.now(),
    });
}

function textDisplay(content: string) {
  return new TextDisplayBuilder().setContent(content);
}

function separator(spacing = SeparatorSpacingSize.Small) {
  return new SeparatorBuilder()
    .setDivider(true)
    .setSpacing(spacing);
}

function field(label: string, value?: string | null) {
  return textDisplay(`**${label}**\n${value?.trim() || notProvided}`);
}

function applicantIdFromCustomId(customId: string) {
  return customId.split("_").pop() ?? "";
}

function readCard(message: Message): CardData | null {
  const root = message.components
    .map((component) => component.toJSON() as unknown as RawComponent)
    .find((component) => component.type === ComponentType.Container);

  if (!root) return null;

  const card: CardData = {
    texts: [],
    fields: new Map(),
  };
  const queue: RawComponent[] = [root];

  while (queue.length > 0) {
    const component = queue.shift();
    if (!component) break;

    if (
      component.type === ComponentType.TextDisplay &&
      component.content
    ) {
      card.texts.push(component.content);
    }

    if (component.accessory?.media?.url) {
      card.iconUrl = component.accessory.media.url;
    }

    if (component.components) {
      queue.unshift(...component.components);
    }
  }

  for (const content of card.texts) {
    const match = content.match(/^\*\*(.+?)\*\*\n([\s\S]*)$/);
    if (match?.[1] && match[2] != null) {
      card.fields.set(match[1], match[2]);
    }
  }

  return card;
}

function readApplication(
  message: Message,
  applicantId: string,
): Application | null {
  const card = readCard(message);
  if (!card) return null;

  return {
    applicantId,
    serverName: card.fields.get("Server Name") ?? notProvided,
    memberCount: card.fields.get("Member Count") ?? notProvided,
    inviteLink: card.fields.get("Invite Link") ?? notProvided,
    robloxGroupLink:
      card.fields.get("Roblox Group Link") ?? notProvided,
    reason: card.fields.get("Why Affiliation?") ?? notProvided,
    iconUrl: card.iconUrl ?? defaultAvatar,
  };
}

function readAffiliate(message: Message): (Affiliate & { accentColor: number }) | null {
  const card = readCard(message);
  if (!card) return null;

  const serverName = card.texts[0]?.match(/^## (.+)/)?.[1];
  const ownerId = card.fields.get("Owner")?.match(/\d+/)?.[0];
  if (!serverName || !ownerId) return null;

  const root = message.components
    .map((component) => component.toJSON() as unknown as RawComponent)
    .find((component) => component.type === ComponentType.Container);

  return {
    serverName,
    ownerId,
    inviteLink: card.fields.get("Server Link") ?? notProvided,
    robloxGroupLink: card.fields.get("Roblox Group") ?? notProvided,
    iconUrl: card.iconUrl ?? defaultAvatar,
    accentColor: root?.accent_color ?? Colors.Green,
  };
}

function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

async function resolveServerIcon(
  client: Client,
  inviteLink: string,
) {
  try {
    const inviteCode = inviteLink.trim().split("/").pop();
    if (!inviteCode) return null;

    const invite = await client.fetchInvite(inviteCode);
    return invite.guild?.iconURL({ size: 256 }) ?? null;
  } catch (error) {
    console.error("Could not resolve the server icon:", error);
    return null;
  }
}

function buildPromptContainer(botName: string) {
  return new ContainerBuilder()
    .setAccentColor(Colors.White)
    .addTextDisplayComponents(
      textDisplay("# H.E.C Affiliation Program"),
    )
    .addSeparatorComponents(
      separator(SeparatorSpacingSize.Large),
    )
    .addTextDisplayComponents(
      textDisplay(
        "### Greetings\nHere you can apply to become an affiliate.",
      ),
    )
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(
      textDisplay(
        [
          "If your application gets accepted, you will receive some benefits:",
          "Head Tag In Game",
          "An Affiliate Representative Role",
          "All announcements and development progress from your group will be posted in affiliate channels.",
        ].join("\n"),
      ),
    )
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(
      textDisplay(
        "**Want to apply?**\nPress the button below to start the application process.",
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(ids.applyButton)
          .setLabel("Apply")
          .setStyle(ButtonStyle.Success),
      ),
    )
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(textDisplay(`-# ${botName}`));
}

function buildReviewContainer(
  application: Application,
  decision: ReviewStatus,
  submittedAt: number,
  withButtons: boolean,
  botName: string,
) {
  let statusText = "⏳ Pending Review";
  let accentColor: number = Colors.Yellow;

  if (decision.kind === "accepted") {
    statusText = "✅ Accepted";
    accentColor = Colors.Green;
  } else if (decision.kind === "denied") {
    statusText = decision.reason
      ? `❌ Denied\n\n**Reason:** ${decision.reason}`
      : "❌ Denied";
    accentColor = Colors.Red;
  }

  const container = new ContainerBuilder()
    .setAccentColor(accentColor)
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          textDisplay(
            "## New Affiliate Application\nA new affiliate request has been submitted.",
          ),
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(application.iconUrl),
        ),
    )
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(
      field(
        "Applicant",
        `<@${application.applicantId}> (${application.applicantId})`,
      ),
      field("Server Name", application.serverName),
      field("Member Count", application.memberCount),
      field("Invite Link", application.inviteLink),
      field("Roblox Group Link", application.robloxGroupLink),
      field("Why Affiliation?", application.reason),
    )
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(field("Status", statusText));

  if (withButtons) {
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${ids.accept}_${application.applicantId}`)
          .setLabel("Accept")
          .setStyle(ButtonStyle.Success)
          .setEmoji("✅"),
        new ButtonBuilder()
          .setCustomId(`${ids.deny}_${application.applicantId}`)
          .setLabel("Deny")
          .setStyle(ButtonStyle.Danger)
          .setEmoji("❌"),
        new ButtonBuilder()
          .setCustomId(`${ids.denyReason}_${application.applicantId}`)
          .setLabel("Deny With Reason")
          .setStyle(ButtonStyle.Secondary)
          .setEmoji("📝"),
      ),
    );
  }

  return container
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(
      textDisplay(
        `-# ${botName} • <t:${submittedAt}:f>`,
      ),
    );
}

function buildAffiliateContainer(
  affiliate: Affiliate,
  accentColor: number = Colors.Green,
  botName = "Affiliate",
) {
  return new ContainerBuilder()
    .setAccentColor(accentColor)
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          textDisplay(`## ${affiliate.serverName}\nNew Affiliate`),
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(affiliate.iconUrl),
        ),
    )
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(field("Owner", `<@${affiliate.ownerId}>`))
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(
      field("Server Link", affiliate.inviteLink),
      field("Roblox Group", affiliate.robloxGroupLink),
    )
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(textDisplay(`-# ${botName}`));
}

function buildNoticeContainer(
  title: string,
  body: string,
  accentColor: number,
  botName: string,
  reason?: string,
) {
  const container = new ContainerBuilder()
    .setAccentColor(accentColor)
    .addTextDisplayComponents(
      textDisplay(`## ${title}\n${body}`),
    );

  if (reason) {
    container
      .addSeparatorComponents(separator())
      .addTextDisplayComponents(field("Reason", reason));
  }

  return container
    .addSeparatorComponents(separator())
    .addTextDisplayComponents(textDisplay(`-# ${botName}`));
}

function textInput(
  customId: string,
  label: string,
  style = TextInputStyle.Short,
) {
  return new ActionRowBuilder<TextInputBuilder>().addComponents(
    new TextInputBuilder()
      .setCustomId(customId)
      .setLabel(label)
      .setStyle(style)
      .setRequired(true),
  );
}

async function postPrompt(
  interaction: ChatInputCommandInteraction,
) {
  if (!interaction.channel?.isSendable()) {
    await interaction.reply({
      content: "This command must be used in a text channel.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!reviewChannelId || !reviewRoleId) {
    await interaction.reply({
      content:
        "Affiliation review settings are not configured. Set REVIEW_CHANNEL_ID and REVIEW_ROLE_ID in your .env file.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  await interaction.channel.send({
    components: [
      buildPromptContainer(interaction.client.user.username),
    ],
    flags: MessageFlags.IsComponentsV2,
  });

  await interaction.editReply({
    content: "✅ Affiliation application prompt posted.",
  });
}

export async function autocomplete(
  interaction: AutocompleteInteraction,
) {
  const focused = interaction.options.getFocused(true);

  if (
    interaction.options.getSubcommand() !== "change" ||
    focused.name !== "post"
  ) {
    await interaction.respond([]);
    return;
  }

  if (!interaction.guild || !forumChannelId) {
    await interaction.respond([]);
    return;
  }

  const query = String(focused.value).trim().toLowerCase();
  let rows: Array<{ thread_id: string; server_name: string }> = [];

  try {
    let queryBuilder = db("affiliations")
      .select("thread_id", "server_name")
      .where({ guild_id: interaction.guild.id })
      .orderBy("updated_at", "desc")
      .limit(25);

    if (query) {
      queryBuilder = queryBuilder
        .where((builder) =>
          builder
            .whereRaw("LOWER(server_name) LIKE ?", [`%${query}%`])
            .orWhereRaw("thread_id LIKE ?", [`%${query}%`]),
        );
    }

    rows = await queryBuilder;
  } catch (error) {
    console.error("Failed to load affiliate posts for autocomplete:", error);
  }

  const choices = rows.map((row) => ({
    name:
      row.server_name.length > 100
        ? `${row.server_name.slice(0, 97)}...`
        : row.server_name,
    value: row.thread_id,
  }));

  if (!interaction.responded) {
    await interaction.respond(choices);
  }
}

async function changeAffiliate(
  interaction: ChatInputCommandInteraction,
) {
  const postId = interaction.options.getString("post", true).trim();

  if (!forumChannelId) {
    await interaction.reply({
      content:
        "Affiliation forum settings are not configured. Set FORUM_CHANNEL_ID in your .env file.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!/^\d{17,20}$/.test(postId)) {
    await interaction.reply({
      content: "Choose a valid affiliate post from the list.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!interaction.guild) {
    await interaction.reply({
      content: "This command can only be used in a server.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const thread = await interaction.guild.channels
    .fetch(postId)
    .catch(() => null);

  if (!thread?.isThread()) {
    await interaction.reply({
      content: "That is not a valid forum post.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (thread.parentId !== forumChannelId) {
    await interaction.reply({
      content: "That post is not in the configured affiliate forum.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const serverName = interaction.options
    .getString("server_name")
    ?.trim();
  const inviteLink = interaction.options
    .getString("invite_link")
    ?.trim();
  const robloxGroupLink = interaction.options
    .getString("roblox_group")
    ?.trim();
  const iconUrl = interaction.options
    .getString("icon_url")
    ?.trim();
  const owner = interaction.options.getUser("owner");

  if (
    !serverName &&
    !inviteLink &&
    !robloxGroupLink &&
    !iconUrl &&
    !owner
  ) {
    await interaction.reply({
      content: "Nothing to change.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (iconUrl && !isValidHttpUrl(iconUrl)) {
    await interaction.reply({
      content: "The icon must be a valid http(s) URL.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const starter = await thread.fetchStarterMessage().catch(() => null);
  if (
    !starter ||
    starter.author.id !== interaction.client.user.id
  ) {
    await interaction.editReply({
      content: "Could not find the affiliate card in that post.",
    });
    return;
  }

  const current = readAffiliate(starter);
  if (!current) {
    await interaction.editReply({
      content: "That post does not contain a readable affiliate card.",
    });
    return;
  }

  let updatedIcon = iconUrl ?? current.iconUrl;
  if (!iconUrl && inviteLink) {
    updatedIcon =
      (await resolveServerIcon(
        interaction.client,
        inviteLink,
      )) ?? current.iconUrl;
  }

  const updated: Affiliate = {
    serverName: serverName ?? current.serverName,
    ownerId: owner?.id ?? current.ownerId,
    inviteLink: inviteLink ?? current.inviteLink,
    robloxGroupLink: robloxGroupLink ?? current.robloxGroupLink,
    iconUrl: updatedIcon,
  };

  try {
    if (thread.archived) {
      await thread.setArchived(false);
    }

    await starter.edit({
      components: [
        buildAffiliateContainer(
          updated,
          current.accentColor,
          interaction.client.user.username,
        ),
      ],
      flags: MessageFlags.IsComponentsV2,
    });

    if (serverName && serverName !== thread.name) {
      await thread.setName(serverName.slice(0, 100));
    }
  } catch (error) {
    console.error("Failed to update the affiliate card:", error);
    await interaction.editReply({
      content:
        "Discord rejected the update. Check that the icon URL is a valid image.",
    });
    return;
  }

  await saveAffiliate(
    interaction.guild.id,
    thread.id,
    starter.id,
    updated,
    current.accentColor,
  ).catch((error) => {
    console.error("Failed to save affiliate changes to Neon:", error);
  });

  await interaction.editReply({
    content: `✅ Updated the affiliate card for **${updated.serverName}**.`,
  });
}

async function showApplicationModal(
  interaction: ButtonInteraction,
) {
  const modal = new ModalBuilder()
    .setCustomId(ids.applyModal)
    .setTitle("Affiliation Application")
    .addComponents(
      textInput("server_name", "Your server name"),
      textInput("invite_link", "Invite link to your server"),
      textInput("member_count", "Server members count"),
      textInput("roblox_group_link", "Roblox group link"),
      textInput(
        "why_affiliation",
        "Why do you want to become an affiliate?",
        TextInputStyle.Paragraph,
      ),
    );

  await interaction.showModal(modal);
}

async function submitApplication(
  interaction: ModalSubmitInteraction,
) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!reviewChannelId || !reviewRoleId) {
    await interaction.editReply({
      content:
        "Affiliate review settings are not configured. Set REVIEW_CHANNEL_ID and REVIEW_ROLE_ID in your .env file.",
    });
    return;
  }

  const reviewChannel = await interaction.client.channels
    .fetch(reviewChannelId)
    .catch(() => null);

  if (
    !reviewChannel ||
    reviewChannel.type !== ChannelType.GuildText
  ) {
    await interaction.editReply({
      content: "Review channel is misconfigured. Contact an admin.",
    });
    return;
  }

  const inviteLink = interaction.fields
    .getTextInputValue("invite_link")
    .trim();
  const iconUrl =
    (await resolveServerIcon(
      interaction.client,
      inviteLink,
    )) ??
    interaction.user.displayAvatarURL({ size: 256 });

  const application: Application = {
    applicantId: interaction.user.id,
    serverName: interaction.fields.getTextInputValue("server_name"),
    memberCount: interaction.fields.getTextInputValue("member_count"),
    inviteLink,
    robloxGroupLink: interaction.fields
      .getTextInputValue("roblox_group_link"),
    reason: interaction.fields
      .getTextInputValue("why_affiliation"),
    iconUrl,
  };

  await reviewChannel.send({
    components: [
      textDisplay(`<@&${reviewRoleId}>`),
      buildReviewContainer(
        application,
        { kind: "pending" },
        Math.floor(Date.now() / 1000),
        true,
        interaction.client.user.username,
      ),
    ],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { roles: [reviewRoleId] },
  });

  await interaction.editReply({
    components: [
      buildNoticeContainer(
        "✅ Affiliate request received",
        "Thank you for reaching out. Your application has been submitted and our team will review it shortly.",
        Colors.Green,
        interaction.client.user.username,
      ),
    ],
    flags: MessageFlags.IsComponentsV2,
  });
}

async function showDenyReasonModal(
  interaction: ButtonInteraction,
) {
  const modal = new ModalBuilder()
    .setCustomId(
      `${ids.denyReasonModal}_${applicantIdFromCustomId(
        interaction.customId,
      )}`,
    )
    .setTitle("Deny Affiliate Application")
    .addComponents(
      textInput(
        "deny_reason",
        "Why are we denying this application?",
        TextInputStyle.Paragraph,
      ),
    );

  await interaction.showModal(modal);
}

async function createAffiliatePost(
  interaction: ButtonInteraction | ModalSubmitInteraction,
  application: Application,
) {
  if (!forumChannelId) {
    console.error(
      "FORUM_CHANNEL_ID is not set. The forum post was skipped.",
    );
    return;
  }

  const forumChannel = await interaction.client.channels
    .fetch(forumChannelId)
    .catch(() => null);

  if (
    !forumChannel ||
    forumChannel.type !== ChannelType.GuildForum
  ) {
    console.error(
      "FORUM_CHANNEL_ID does not point to a valid forum channel.",
    );
    return;
  }

  const applicant = await interaction.client.users
    .fetch(application.applicantId)
    .catch(() => null);

  const affiliate: Affiliate = {
    serverName: application.serverName,
    ownerId: application.applicantId,
    inviteLink: application.inviteLink,
    robloxGroupLink: application.robloxGroupLink,
    iconUrl: application.iconUrl,
  };

  const iconCandidates = [
    affiliate.iconUrl,
    applicant?.displayAvatarURL({ size: 256 }) ?? defaultAvatar,
  ];

  for (const iconUrl of iconCandidates) {
    try {
      const thread = await forumChannel.threads.create({
        name: affiliate.serverName.slice(0, 100),
        message: {
          components: [
            buildAffiliateContainer({
              ...affiliate,
              iconUrl,
            }, Colors.Green, interaction.client.user.username),
          ],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: {
            parse: [],
            users: [],
            roles: [],
          },
        },
      });

      const starter = await thread.fetchStarterMessage().catch(() => null);
      await saveAffiliate(
        thread.guildId,
        thread.id,
        starter?.id ?? null,
        { ...affiliate, iconUrl },
        Colors.Green,
      ).catch((error) => {
        console.error("Failed to save the affiliate to Neon:", error);
      });
      return;
    } catch (error) {
      console.error("Could not create the affiliate forum post:", error);
    }
  }
}

async function finalizeApplication(
  interaction: ButtonInteraction | ModalSubmitInteraction,
  message: Message,
  decision: Decision,
) {
  const applicantId = applicantIdFromCustomId(interaction.customId);
  const application = readApplication(message, applicantId);

  if (!application) {
    await interaction.editReply({
      content:
        "Could not read this application. Was the message modified?",
    });
    return;
  }

  await message.edit({
    components: [
      buildReviewContainer(
        application,
        decision,
        Math.floor(message.createdTimestamp / 1000),
        false,
        interaction.client.user.username,
      ),
    ],
    flags: MessageFlags.IsComponentsV2,
  });

  if (decision.kind === "accepted") {
    await createAffiliatePost(interaction, application);
  }

  let notice: ContainerBuilder;
  if (decision.kind === "accepted") {
    notice = buildNoticeContainer(
      "🎉 Affiliate application accepted",
      "Congratulations! Your affiliate request has been accepted. We are excited to work with you.",
      Colors.Green,
      interaction.client.user.username,
    );
  } else if (decision.reason) {
    notice = buildNoticeContainer(
      "📝 Affiliate application update",
      "Your affiliate request has been denied.",
      Colors.Red,
      interaction.client.user.username,
      decision.reason,
    );
  } else {
    notice = buildNoticeContainer(
      "⚠️ Affiliate application update",
      "Unfortunately, your affiliate request was not approved at this time. We appreciate your interest and encourage you to apply again in the future.",
      Colors.Red,
      interaction.client.user.username,
    );
  }

  try {
    const applicant = await interaction.client.users.fetch(applicantId);
    await applicant.send({
      components: [notice],
      flags: MessageFlags.IsComponentsV2,
    });
  } catch (error) {
    console.error("Could not DM the applicant:", error);
  }

  if (decision.kind === "accepted") {
    await interaction.editReply({
      content: "✅ Application accepted.",
    });
  } else if (decision.reason) {
    await interaction.editReply({
      content: "✅ Successfully denied the application with a reason.",
    });
  } else {
    await interaction.editReply({
      content: "✅ Application denied.",
    });
  }
}

async function handleDecision(
  interaction: ButtonInteraction,
  decision: Decision,
) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  await finalizeApplication(
    interaction,
    interaction.message,
    decision,
  );
}

async function handleDenyReasonSubmission(
  interaction: ModalSubmitInteraction,
) {
  if (!interaction.isFromMessage()) return;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const reason = interaction.fields
    .getTextInputValue("deny_reason")
    .trim();

  await finalizeApplication(
    interaction,
    interaction.message,
    { kind: "denied", reason },
  );
}

export async function handleApplicationInteractions(
  interaction: Interaction,
) {
  try {
    if (interaction.isButton()) {
      if (interaction.customId === ids.applyButton) {
        await showApplicationModal(interaction);
        return;
      }

      if (interaction.customId.startsWith(ids.accept)) {
        await handleDecision(interaction, { kind: "accepted" });
        return;
      }

      if (interaction.customId.startsWith(ids.denyReason)) {
        await showDenyReasonModal(interaction);
        return;
      }

      if (interaction.customId.startsWith(ids.deny)) {
        await handleDecision(interaction, { kind: "denied" });
        return;
      }
    }

    if (interaction.isModalSubmit()) {
      if (interaction.customId === ids.applyModal) {
        await submitApplication(interaction);
        return;
      }

      if (
        interaction.customId.startsWith(ids.denyReasonModal)
      ) {
        await handleDenyReasonSubmission(interaction);
      }
    }
  } catch (error) {
    console.error("Affiliation interaction failed:", error);

    if (!interaction.isRepliable()) return;

    const response = "Something went wrong while processing that request.";

    try {
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: response,
          flags: MessageFlags.Ephemeral,
        });
      } else {
        await interaction.reply({
          content: response,
          flags: MessageFlags.Ephemeral,
        });
      }
    } catch {
      return;
    }
  }
}

const affiliationCommand = {
  requiredPermissions: PermissionFlagsBits.Administrator,
  data: new SlashCommandBuilder()
    .setName("affiliation")
    .setDescription("Manage the affiliation program")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((subcommand) =>
      subcommand
        .setName("post")
        .setDescription("Post the affiliation application prompt"),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("change")
        .setDescription("Change an affiliate forum card")
        .addStringOption((option) =>
          option
            .setName("post")
            .setDescription("Choose an affiliate forum post")
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addStringOption((option) =>
          option
            .setName("server_name")
            .setDescription("New server name"),
        )
        .addUserOption((option) =>
          option
            .setName("owner")
            .setDescription("New owner"),
        )
        .addStringOption((option) =>
          option
            .setName("invite_link")
            .setDescription("New server invite link"),
        )
        .addStringOption((option) =>
          option
            .setName("roblox_group")
            .setDescription("New Roblox group link"),
        )
        .addStringOption((option) =>
          option
            .setName("icon_url")
            .setDescription("Custom icon URL"),
        ),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.inGuild()) {
      await interaction.reply({
        content: "This command can only be used in a server.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (
      !interaction.memberPermissions?.has(
        PermissionFlagsBits.Administrator,
      )
    ) {
      await interaction.reply({
        content: "Only administrators can use this command.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const subcommand = interaction.options.getSubcommand();

    if (subcommand === "post") {
      await postPrompt(interaction);
      return;
    }

    if (subcommand === "change") {
      await changeAffiliate(interaction);
    }
  },
  autocomplete,
};

export const data = affiliationCommand.data;
export const requiredPermissions =
  affiliationCommand.requiredPermissions;
export const execute = affiliationCommand.execute;
export default affiliationCommand;
