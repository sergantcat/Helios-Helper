import {
  SlashCommandBuilder,
  ContainerBuilder,
  Colors,
  PermissionFlagsBits,
  ChatInputCommandInteraction,
  MessageFlags,
  Message,
  TextDisplayComponent,
  SeparatorComponent,
  SeparatorSpacingSize,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("dm")
  .setDescription("[Mod] Allows to dm a user")
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("The user to message")
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName("text")
      .setDescription("Text you want to send to the user")
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName("anonymous")
      .setDescription("Should the sender be anonymous?")
      .setRequired(true)
      .addChoices(
        { name: "True", value: "true" },
        { name: "False", value: "false" },
      ),
  )
  .addAttachmentOption((option) =>
    option
      .setName("picture")
      .setDescription("An image file to send to the user")
      .setRequired(false),
  );

export async function execute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    const container = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          "You do not have the required permission to use this command.",
        ),
      );

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  const user = interaction.options.getUser("user", true);
  const text = interaction.options.getString("text", true);
  const picture = interaction.options.getAttachment("picture");
  const anonymous = interaction.options.getString('anonymous')

  const container = new ContainerBuilder()
    .setAccentColor(Colors.Yellow)
   if (anonymous === "true") {
    container.addTextDisplayComponents(TextDisplayComponent=>TextDisplayComponent
      .setContent(`# You've recived a DM`)
    )
  }
  if(anonymous === "false"){
    container.addTextDisplayComponents(TextDisplayComponent=>TextDisplayComponent
      .setContent(`# You've recived a DM from <@${interaction.user.id}>`)
    )
  }
    container.addSeparatorComponents((SeparatorComponent) =>
      SeparatorComponent.setDivider(true).setSpacing(
        SeparatorSpacingSize.Small,
      ),
    )
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent(`\`\`\`${text}\`\`\``),
    );
  if (picture) {
    container.addMediaGalleryComponents((gallery) =>
      gallery.addItems((item) => item.setURL(picture.url)),
    );
  }
  container
    .addSeparatorComponents((separator) =>
      separator.setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent(
        `${interaction.client.user.username} ● <t:${Math.floor(Date.now() / 1000)}:t>`,
      ),
    );

  try {
    await user.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
  } catch (error) {
    const errcontainer = new ContainerBuilder()
      .setAccentColor(Colors.Red)
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(
          `Message Sending Failure, Failed to DM ${user.tag} `,
        ),
      );
    console.error(`Failed to DM ${user.tag}:`, error);
    await interaction.reply({
      components: [errcontainer],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
    return;
  }
  const completecontainer = new ContainerBuilder()
    .setAccentColor(Colors.Green)
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent(`Message sent to ${user.tag}`),
    );

  await interaction.reply({
    components: [completecontainer],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
  });
}
