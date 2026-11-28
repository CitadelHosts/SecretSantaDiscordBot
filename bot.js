import 'dotenv/config';
import fs from 'node:fs';
import {
  Client, GatewayIntentBits, SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
} from 'discord.js';
import { draw } from './draw.js';

const DATA_DIR = process.env.DATA_DIR || '.';
fs.mkdirSync(DATA_DIR, { recursive: true });
const DATA_FILE = `${DATA_DIR}/data.json`;
// { [guildId]: { participants: { [userId]: wishlist }, drawn: bool } }
let data = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) : {};
const save = () => fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
const guild = (id) => (data[id] ??= { participants: {}, drawn: false });

const command = new SlashCommandBuilder()
  .setName('santa')
  .setDescription('Secret Santa')
  .addSubcommand((s) => s.setName('join').setDescription('Join the Secret Santa')
    .addStringOption((o) => o.setName('wishlist').setDescription('Gift ideas for your Santa')))
  .addSubcommand((s) => s.setName('leave').setDescription('Leave the Secret Santa'))
  .addSubcommand((s) => s.setName('list').setDescription('See who has joined'))
  .addSubcommand((s) => s.setName('draw').setDescription('(Admin) Draw names and DM everyone'))
  .addSubcommand((s) => s.setName('reset').setDescription('(Admin) Clear everything'));

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  await client.application.commands.set([command]);
  console.log(`Logged in as ${client.user.tag}`);
});

client.on('interactionCreate', async (i) => {
  if (!i.isChatInputCommand() || i.commandName !== 'santa' || !i.guildId) return;
  const g = guild(i.guildId);
  const sub = i.options.getSubcommand();
  const isAdmin = i.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
  const reply = (content, ephemeral = true) =>
    i.reply({ content, flags: ephemeral ? MessageFlags.Ephemeral : undefined });

  if (sub === 'join') {
    if (g.drawn) return reply('Names were already drawn.');
    g.participants[i.user.id] = i.options.getString('wishlist') ?? '';
    save();
    return reply(`🎄 <@${i.user.id}> joined! (${Object.keys(g.participants).length} people)`, false);
  }
  if (sub === 'leave') {
    if (g.drawn) return reply('Names were already drawn — ask an admin to /santa reset.');
    delete g.participants[i.user.id];
    save();
    return reply('You left the Secret Santa.');
  }
  if (sub === 'list') {
    const ids = Object.keys(g.participants);
    return reply(ids.length ? `Participants (${ids.length}): ${ids.map((id) => `<@${id}>`).join(', ')}` : 'Nobody yet — use /santa join', false);
  }
  if (!isAdmin) return reply('You need the Manage Server permission for that.');

  if (sub === 'reset') {
    data[i.guildId] = { participants: {}, drawn: false };
    save();
    return reply('Secret Santa reset.', false);
  }
  if (sub === 'draw') {
    const ids = Object.keys(g.participants);
    if (ids.length < 3) return reply('Need at least 3 people.');
    if (g.drawn) return reply('Already drawn. Use /santa reset to start over.');
    await i.deferReply({ flags: MessageFlags.Ephemeral });

    const failed = [];
    for (const [giver, receiver] of draw(ids)) {
      try {
        const user = await client.users.fetch(giver);
        const wish = g.participants[receiver];
        await user.send(
          `🎅 **Secret Santa in ${i.guild.name}!**\nYou're buying a gift for <@${receiver}>.` +
          (wish ? `\nTheir wishlist: ${wish}` : '') + `\nShhh — keep it secret!`,
        );
      } catch {
        failed.push(giver);
      }
    }
    g.drawn = true;
    save();
    await i.editReply(failed.length
      ? `Drawn, but I couldn't DM: ${failed.map((id) => `<@${id}>`).join(', ')} (they need DMs from server members enabled). Use /santa reset and redraw after they fix it.`
      : 'Done! Everyone got a DM.');
    return i.channel?.send('🎁 Names have been drawn — check your DMs!');
  }
});

client.login(process.env.DISCORD_TOKEN);
