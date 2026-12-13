# urbot — Built-in OccupySaaS × UprizeOS Discord Bot (Apache-2.0)

`urbot` ships directly inside UprizeOS so any OccupySaaS contributor or community can self-host the Discord companion alongside the UprizeOS spatial shell.

## Commands

- `/uprize onboard [track] [github]` — personalized Linux/macOS/Windows/Docker dev bootstrap commands
- `/uprize status` — live health check for UprizeOS, `occupysaas.aitherium.com`, and `Aitherium/uprizeos`
- `/uprize build-ui <prompt> [verb]` — compiles a live A2UI v0.9 app window against UprizeOS's `/api/uprize/generate-ui`
- `/uprize claim <issue_url> [github]` — tracks contributor claims on `Aitherium/uprizeos` and `occupysaas/*` GitHub issues
- `@urbot <question>` — optional OpenAI-compatible assistant reply when `OPENAI_BASE_URL` is configured

## Run with Docker Compose

```bash
DISCORD_BOT_TOKEN=<your-discord-bot-token> \
DISCORD_GUILD_ID=1561399233846972457 \
docker compose --profile bot up --build -d
```
