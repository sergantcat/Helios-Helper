import "dotenv/config";
import {
  Events,
  ContainerBuilder,
  Colors,
  MessageFlags,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SectionBuilder,
  ThumbnailBuilder,
} from "discord.js";
import type { GuildMember, PartialGuildMember } from "discord.js";

export const name = Events.GuildMemberAdd;

export async function execute(
  member: GuildMember | PartialGuildMember,
): Promise<void> {
  const fullMember = member.partial ? await member.fetch() : member;
  const channelId = process.env.GREET_CHANNEL_ID?.trim();
  const serverMembersCount = fullMember.guild.memberCount;
  const channel = channelId
    ? await fullMember.guild.channels.fetch(channelId)
    : fullMember.guild.systemChannel;

  if (!channel?.isSendable()) return;

  const container = new ContainerBuilder()
    .setAccentColor(Colors.Green)
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# Welcome to the server, ${fullMember}!`,
          ),
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(
            fullMember.displayAvatarURL({ size: 256 }),
          ),
        ),
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
        .setDivider(true)
        .setSpacing(SeparatorSpacingSize.Small),
    )
     .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### Server members count: ${serverMembersCount}`,
      ),
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${fullMember.client.user?.username ?? "Bot"} ● <t:${Math.floor((fullMember.joinedTimestamp ?? Date.now()) / 1000)}:R>`,
      ),
    );

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  });
}
