import "dotenv/config";
import path from "node:path";
import {
  ChatInputCommandInteraction,
  Client,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  Partials,
  ActivityType,
  ContainerBuilder,
  Colors,
  SeparatorSpacingSize,
  MessageFlags,
} from "discord.js";
import { loadCommands, loadEvents } from "./loader.js";

function requireEnv(name: string, message: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(message);
  }
  return value;
}

const token = requireEnv(
  "DISCORD_TOKEN",
  "DISCORD_TOKEN is missing. Add it to the .env file.",
);
const clientId = requireEnv(
  "DISCORD_CLIENT_ID",
  "DISCORD_CLIENT_ID is missing. Add it to the .env file.",
);
const guildIds = [
  ...new Set(
    [process.env.DISCORD_GUILD_ID, process.env.DISCORD_GUILD_ID_2]
      .map((guildId) => guildId?.trim())
      .filter((guildId): guildId is string => Boolean(guildId)),
  ),
];

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.Reaction,
    Partials.User,
  ],
});

async function startBot() {
  const commands = await loadCommands(
    path.resolve(process.cwd(), "src", "commands"),
  );
  const events = await loadEvents(path.resolve(process.cwd(), "src", "events"));

for (const event of events) {
  if (event.once) {
    client.once(event.name, (...args) => event.execute(...args));
  } else {
    client.on(event.name, (...args) => event.execute(...args));
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Ready! Logged in as ${readyClient.user.tag}`);
  readyClient.user.setPresence({
    activities: [
      {
        name: "custom",
        state:
          "I love Eating Code Erycd14 Feeds me | Managing And Moderating H.E.C",
        type: ActivityType.Custom,
      },
    ],
    status: "dnd",
  });

  const rest = new REST({ version: "10" }).setToken(token);
  const commandData = [...commands.values()].map((command) =>
    command.data.toJSON(),
  );
  const commandNames = new Set<string>();
  const duplicateCommandNames = new Set<string>();

  for (const command of commandData) {
    const commandName = command.name.toLowerCase();
    if (commandNames.has(commandName)) {
      duplicateCommandNames.add(commandName);
    }
    commandNames.add(commandName);
  }

  if (duplicateCommandNames.size > 0) {
    console.error(
      `Skipping slash-command registration because duplicate command names were found: ${[...duplicateCommandNames].join(", ")}`,
    );
    return;
  }

  if (guildIds.length === 0) {
    console.warn(
      "DISCORD_GUILD_ID and DISCORD_GUILD_ID_2 are missing. Skipping slash command registration.",
    );
  } else {
    try {
      await rest.put(Routes.applicationCommands(clientId), { body: [] });
      console.log("Cleared global slash commands before guild registration.");
    } catch (error) {
      console.error(
        "Failed to clear global slash commands; skipping guild registration to avoid duplicates:",
        error,
      );
      return;
    }

    for (const guildId of guildIds) {
      try {
        await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
          body: commandData,
        });
        console.log(
          `Registered ${commandData.length} guild command(s) in guild ${guildId}.`,
        );
      } catch (error) {
        console.error(
          `Failed to register slash commands in guild ${guildId}:`,
          error,
        );
      }
    }
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isAutocomplete()) {
    const command = commands.get(interaction.commandName);

    try {
      if (command?.autocomplete) {
        await command.autocomplete(interaction);
      } else {
        await interaction.respond([]);
      }
    } catch (error) {
      console.error(
        `Error handling autocomplete for /${interaction.commandName}:`,
        error,
      );
      if (!interaction.responded) {
        try {
          await interaction.respond([]);
        } catch (respondError) {
          if (
            !(
              respondError &&
              typeof respondError === "object" &&
              "code" in respondError &&
              respondError.code === 10062
            )
          ) {
            console.error(
              "Failed to respond to expired autocomplete interaction:",
              respondError,
            );
          }
        }
      }
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = commands.get(interaction.commandName);
  if (!command) {
    await interaction.reply({
      content: "Unknown command.",
      ephemeral: true,
    });
    return;
  }
  const container = new ContainerBuilder()
    .setAccentColor(Colors.Red)
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent("# An Error Occurred"),
    )
    .addSeparatorComponents((separator) =>
      separator.setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent(
        "If this issue keeps happening, contact erycd14 or make a bug report.",
      ),
    )
    .addSeparatorComponents((separator) =>
      separator.setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addTextDisplayComponents((textDisplay) =>
      textDisplay.setContent(`${interaction.client.user.username}`),
    );

  try {
    await command.execute(interaction as ChatInputCommandInteraction);
  } catch (error) {
    console.error(`Error executing /${interaction.commandName}:`, error);

    const response = {
      components: [container],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(response);
    } else {
      await interaction.reply(response);
    }
  }
});

  await client.login(token);
}

startBot().catch((error) => {
  console.error("Failed to start the bot:", error);
  process.exitCode = 1;
});
