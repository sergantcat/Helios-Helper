// this command is also vibecoded due to my lack of knowldege /:
import {
  SlashCommandBuilder,
  ContainerBuilder,
  Colors,
  PermissionFlagsBits,
  ChatInputCommandInteraction,
  MessageFlags,
} from "discord.js";
import type { Collection, GuildTextBasedChannel, Message } from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("archive")
  .setDescription("Archives the under investigation channel content")
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers);

async function collectMessages(
  channel: GuildTextBasedChannel,
): Promise<Message<true>[]> {
  const messages: Message<true>[] = [];
  let before: string | undefined;

  while (true) {
    const options: { limit: number; before?: string } = { limit: 100 };
    if (before) options.before = before;

    const batch: Collection<
      string,
      Message<true>
    > = await channel.messages.fetch(options);
    if (batch.size === 0) break;

    messages.push(...batch.values());
    const oldest = batch.last();
    if (!oldest || batch.size < 100) break;
    before = oldest.id;
  }

  return messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function buildArchiveHtml(
  channel: GuildTextBasedChannel,
  messages: Message<true>[],
): string {
  const messageHtml = messages.map((message) => {
    const authorName = message.member?.displayName || message.author.username;
    const content = message.content
      ? escapeHtml(message.content).replace(/\n/g, "<br>")
      : "<span class=\"empty\">[No text content]</span>";
    const edited = message.editedTimestamp
      ? `<span class="meta">(edited ${escapeHtml(new Date(message.editedTimestamp).toISOString())})</span>`
      : "";
    const reply = message.reference?.messageId
      ? `<span class="meta">Replying to ${escapeHtml(message.reference.messageId)}</span>`
      : "";

    const attachments = [...message.attachments.values()]
      .map((attachment) =>
        `<div class="attachment">Attachment: <a href="${escapeHtml(attachment.url)}">${escapeHtml(attachment.name ?? "unnamed")}</a></div>`,
      )
      .join("");

    const embeds = message.embeds
      .map(
        (embed) =>
          `<div class="embed"><pre>${escapeHtml(JSON.stringify(embed.toJSON(), null, 2))}</pre></div>`,
      )
      .join("");

    const stickers = [...message.stickers.values()]
      .map((sticker) => escapeHtml(sticker.name))
      .join(", ");
    const stickerHtml = stickers
      ? `<div class="meta">Stickers: ${stickers}</div>`
      : "";

    const reactions = [...message.reactions.cache.values()]
      .map(
        (reaction) =>
          `${escapeHtml(reaction.emoji.name ?? reaction.emoji.id ?? "unknown")}:${reaction.count}`,
      )
      .join(" ");
    const reactionHtml = reactions
      ? `<div class="reactions">Reactions: ${reactions}</div>`
      : "";

    return `
      <article class="message" id="${escapeHtml(message.id)}">
        <img class="avatar" src="${escapeHtml(message.author.displayAvatarURL({ size: 64 }))}" alt="">
        <div class="body">
          <div class="header">
            <strong>${escapeHtml(authorName)}</strong>
            <span class="tag">${escapeHtml(message.author.tag)}</span>
            <time datetime="${new Date(message.createdTimestamp).toISOString()}">${escapeHtml(new Date(message.createdTimestamp).toLocaleString())}</time>
            ${edited}
            ${reply}
          </div>
          <div class="content">${content}</div>
          ${attachments}
          ${embeds}
          ${stickerHtml}
          ${reactionHtml}
        </div>
      </article>`;
  }).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Archive: ${escapeHtml(channel.name)}</title>
  <style>
    body { background: #313338; color: #dbdee1; font-family: Arial, sans-serif; margin: 0; }
    .top { background: #2b2d31; border-bottom: 1px solid #3f4147; padding: 24px; }
    h1 { margin: 0 0 8px; color: #fff; }
    .meta { color: #b5bac1; font-size: 13px; }
    .messages { max-width: 1000px; margin: 0 auto; padding: 12px 20px 40px; }
    .message { display: flex; gap: 12px; padding: 10px 8px; }
    .message:hover { background: #2e3035; }
    .avatar { width: 40px; height: 40px; border-radius: 50%; flex: none; }
    .body { min-width: 0; }
    .header { line-height: 20px; }
    .header time { color: #949ba4; font-size: 12px; margin-left: 8px; }
    .tag { color: #949ba4; font-size: 13px; margin-left: 6px; }
    .content { margin-top: 2px; white-space: normal; overflow-wrap: anywhere; }
    .empty { color: #949ba4; font-style: italic; }
    .attachment { margin-top: 8px; }
    a { color: #00a8fc; }
    .embed { margin-top: 8px; border-left: 4px solid #5865f2; background: #2b2d31; }
    pre { margin: 0; padding: 10px; overflow: auto; color: #dbdee1; }
    .reactions { margin-top: 6px; color: #b5bac1; }
  </style>
</head>
<body>
  <header class="top">
    <h1>#${escapeHtml(channel.name)}</h1>
    <div class="meta">Guild: ${escapeHtml(channel.guild.name)} (${escapeHtml(channel.guildId)})</div>
    <div class="meta">Channel ID: ${escapeHtml(channel.id)} · Archived: ${escapeHtml(new Date().toISOString())}</div>
    <div class="meta">${messages.length} messages</div>
  </header>
  <main class="messages">${messageHtml}</main>
</body>
</html>`;
}

async function deleteMessages(
  channel: GuildTextBasedChannel,
  messages: Message<true>[],
): Promise<{ deleted: number; failed: number }> {
  const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const recent = messages.filter(
    (message) => message.createdTimestamp > cutoff,
  );
  const old = messages.filter((message) => message.createdTimestamp <= cutoff);
  let deleted = 0;
  let failed = 0;

  for (let index = 0; index < recent.length; index += 100) {
    const batch = recent.slice(index, index + 100);
    try {
      const deletedBatch = await channel.bulkDelete(batch, true);
      deleted += deletedBatch.size;
    } catch (error) {
      console.error("Failed to bulk-delete archived messages:", error);
      failed += batch.length;
    }
  }

  for (const message of old) {
    try {
      await message.delete();
      deleted += 1;
    } catch (error) {
      console.error(`Failed to delete message ${message.id}:`, error);
      failed += 1;
    }
  }

  return { deleted, failed };
}

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!interaction.inGuild() || !interaction.guild) {
    await interaction.editReply({
      content: "This command can only be used in a server.",
    });
    return;
  }

  if (
    !interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)
  ) {
    await interaction.editReply({
      content: "You do not have permission to use this command.",
    });
    return;
  }

  const archiveChannelId = process.env.ARCHIVE_CHANNEL_ID?.trim();
  if (!archiveChannelId) {
    await interaction.editReply({
      content: "ARCHIVE_CHANNEL_ID is not configured.",
    });
    return;
  }

  const channel = interaction.channel;
  if (!channel?.isTextBased() || !("messages" in channel)) {
    await interaction.editReply({
      content: "This command can only be used in a text channel.",
    });
    return;
  }

  if (channel.id !== archiveChannelId) {
    await interaction.editReply({
      content: `This command can only be used in the configured archive channel (<#${archiveChannelId}>).`,
    });
    return;
  }

  const guildTextChannel = channel as GuildTextBasedChannel;

  try {
    const messages = await collectMessages(guildTextChannel);
    const archiveHtml = buildArchiveHtml(guildTextChannel, messages);
    const safeChannelName = guildTextChannel.name.replace(/[^a-z0-9_-]/gi, "-");
    const fileName = `${safeChannelName}-${guildTextChannel.id}-${Date.now()}.html`;
    const deletion = await deleteMessages(guildTextChannel, messages);

    const logChannelId =
      process.env.ARCHIVE_LOG_CHANNEL_ID?.trim() ||
      process.env.LOG_CHANNEL_ID?.trim() ||
      process.env.LOG_CHANNEL?.trim() ||
      process.env.Log_Channel?.trim();
    let logSent = false;

    if (logChannelId) {
      try {
        const logChannel = await interaction.guild.channels.fetch(logChannelId);
        if (logChannel?.isTextBased() && "send" in logChannel) {
          const logContainer = new ContainerBuilder()
            .setAccentColor(
              deletion.failed === 0 ? Colors.Green : Colors.Yellow,
            )
            .addTextDisplayComponents((textDisplay) =>
              textDisplay.setContent(
                [
                  "## Channel Archive",
                  `Channel: ${guildTextChannel} (${guildTextChannel.id})`,
                  `Archived by: ${interaction.user} (${interaction.user.id})`,
                  `Messages archived: ${messages.length}`,
                  `Messages deleted: ${deletion.deleted}`,
                  `Deletion failures: ${deletion.failed}`,
                  `Archive file: ${fileName}`,
                ].join("\n"),
              ),
            );

          await logChannel.send({
            components: [logContainer],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] },
          });
          logSent = true;
        }
      } catch (error) {
        console.error("Failed to send the archive log:", error);
      }
    }

    await interaction.editReply({
      content: [
        `Archived **${messages.length}** messages from ${guildTextChannel}.`,
        `Deleted **${deletion.deleted}** messages.`,
        deletion.failed > 0
          ? `Could not delete **${deletion.failed}** messages.`
          : "All archived messages were deleted.",
        logSent
          ? "The archive log was sent."
          : "The archive log was not sent because no valid log channel is configured or available.",
      ].join("\n"),
      files: [
        {
          attachment: Buffer.from(archiveHtml, "utf8"),
          name: fileName,
        },
      ],
    });
  } catch (error) {
    console.error("Failed to archive channel:", error);
    await interaction.editReply({
      content:
        "The channel archive failed. No further message deletion was requested.",
    });
  }
}
