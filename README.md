# 🎅 Secret Santa Bot

A Discord bot that runs your server's Secret Santa. Everyone joins with a slash command and adds a wishlist.
When you're ready, an admin draws names and the bot DMs each person who they're buying for, along with that person's wishlist.
Nobody draws themselves, and nobody (not even the admin) can see the full list of matches.

- **Node.js 20+** with **discord.js v14**
- No database: state is one small JSON file kept on a persistent volume
- About 150 lines of code, so it's a good first project to read, change and deploy

The bot connects to Discord and stays online, so it needs a server that's always on.
That's what the CitadelHosts steps below are for.

## How it works

1. **Invite the bot** to your Discord server (see [Create the Discord bot](#1-create-the-discord-bot)).
2. **People join** with `/santa join`, optionally adding gift ideas: `/santa join wishlist: cozy socks, a good book`.
   Running it again updates your wishlist.
3. **Anyone can check** who's in with `/santa list`.
4. **An admin runs `/santa draw`.** The bot shuffles everyone into one random circle and each person gives to the next,
   so everyone gives one gift and gets one gift. Each person gets a DM with their match.
5. The bot posts "Names have been drawn — check your DMs!" in the channel.

### Commands

| Command | Who | What it does |
| --- | --- | --- |
| `/santa join [wishlist]` | Anyone | Join, or update your wishlist |
| `/santa leave` | Anyone | Leave (only before the draw) |
| `/santa list` | Anyone | Show who has joined |
| `/santa draw` | Admins | Draw names and DM everyone (needs at least 3 people) |
| `/santa reset` | Admins | Clear everyone and start over |

"Admins" means anyone with the **Manage Server** permission. Each Discord server the bot is in runs its own separate Secret Santa.

### Good to know

- **DMs have to be open.** If someone has "Allow direct messages from server members" turned off, the bot can't reach them.
  It tells the admin who it couldn't DM. They fix their setting, then the admin runs `/santa reset`, everyone re-joins, and the admin draws again.
- **Matches aren't saved.** The bot only stores who joined and their wishlists, so nobody can peek at the matches later, including you.
  If someone loses their DM, the only fix is a reset and a redraw.
- **Slash commands can take a few minutes** to show up after the bot first starts (occasionally up to an hour).

## 1. Create the Discord bot

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**.
2. Open **Bot**, click **Reset Token**, and copy the token. Treat it like a password: anyone with it controls your bot.
3. Open **OAuth2 → URL Generator**. Tick the scopes **`bot`** and **`applications.commands`**, then under Bot Permissions tick **Send Messages**.
4. Open the generated URL and add the bot to your server.

The bot doesn't need any privileged intents, so you can leave those toggles off.

## 2. Deploy

The bot ships as **one Docker image** with no ports. It reads two environment variables:

| Variable | Required | What it is |
| --- | --- | --- |
| `DISCORD_TOKEN` | Yes | Your bot token from step 1 |
| `DATA_DIR` | No | Where `data.json` is saved. The image sets it to `/data`; mount a volume there so data survives redeploys. |

### CitadelHosts

CitadelHosts runs prebuilt images from your Smart Image Registry, so you build and push first,
then import `citadelhosts-compose.yml`.

**1. Create a Territory** from the Dashboard if you don't have one. The smallest size is plenty for this bot.

**2. Build and push the image.** Either:

- **GitHub Actions (automatic):** push this project to a GitHub repo and add two repository secrets
  (Settings → Secrets and variables → Actions):
  `REGISTRY_USERNAME` (your CitadelHosts username) and `REGISTRY_PASSWORD` (an API key `cht_...`
  with read + write scope, from Dashboard → Profile → API Keys).
  [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs the tests, then builds and pushes `secret-santa:latest` on every push to `main`.
- **Docker CLI (manual)**, from the project folder:

  ```bash
  docker build -t registry.citadelhosts.com/secret-santa:latest .
  docker login registry.citadelhosts.com
  docker push registry.citadelhosts.com/secret-santa:latest
  ```

  For `docker login`, use your username and an API key as the password.

**3. Create the application.** Open Apps → Create Application → Import from docker-compose.yml,
paste `citadelhosts-compose.yml`, click Parse & preview, then Create.

**4. Deploy it** to your Territory. You'll be asked for one value, `DISCORD_TOKEN`: paste your bot token.

**5. Check it's working.** The app should show **Running**, the bot should appear online in your server's member list,
and typing `/santa` should show the commands.

Notes on the CitadelHosts compose file:

- The bot only makes outgoing connections to Discord, so there's no `ports:` entry and no Access Link to open.
- Wishlists and the participant list live in the `santadata` named volume, which is kept across redeploys.
- To update: push a new image. If the app follows the `latest` tag (Automatic deploy mode) it redeploys on its own;
  otherwise redeploy it from Deploy Controls.

### Your own server (Docker Compose)

```bash
cp .env.example .env   # then paste your bot token
docker compose up -d --build
```

Logs: `docker compose logs -f bot`.

## Local development

Requires Node.js 20+.

```bash
npm install
cp .env.example .env   # then paste your bot token
npm start
```

Use a separate test bot and a private test server while you're developing, so you don't DM your real friends by accident.
Locally, `data.json` is written to the project folder (it's in `.gitignore`).

**Tests** check the name draw: everyone gives once, receives once, and never gets themselves.

```bash
npm test
```

## Project layout

| File | What's in it |
| --- | --- |
| `bot.js` | Slash commands, saving state, sending DMs |
| `draw.js` | The name-drawing logic |
| `test/draw.test.js` | Tests for the draw |
| `Dockerfile` | Builds the production image |
| `citadelhosts-compose.yml` | Import this into CitadelHosts |
| `docker-compose.yml` | Self-hosting on your own machine |
| `.github/workflows/deploy.yml` | Tests, builds and pushes to the CitadelHosts registry |

## Ideas for making it your own

- Add a gift budget or exchange date to the draw announcement
- Let people DM their Santa anonymously through the bot
- Add exclusions so couples don't draw each other
- Send a reminder DM a few days before the gift exchange
