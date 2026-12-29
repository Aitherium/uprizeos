"""urbot — Clean-Room Open-Source OccupySaaS x UprizeOS Discord Bot (Apache-2.0).

Drives any running UprizeOS instance (`UPRIZE_URL`) and any OpenAI-compatible
model endpoint (`OPENAI_BASE_URL`) directly from Discord via one clean `/uprize`
command group:

  /uprize onboard [track] [github]   Self-service dev bootstrap commands
  /uprize status                     Live probe of UprizeOS + OSS repo
  /uprize build-ui <prompt> [verb]   Live A2UI v0.9 dynamic app generation
  /uprize claim <issue_url> [github] Local JSON-backed issue claim tracker

Mentions (`@urbot <question>`) answer via `OPENAI_BASE_URL/v1/chat/completions`
when configured. Zero proprietary code, zero hardcoded secrets.
"""
from __future__ import annotations

import json
import os
import re
import time
import urllib.parse
from pathlib import Path
from typing import Any

import discord
import httpx
from discord import app_commands

UPRIZE_URL = os.environ.get("UPRIZE_URL", "http://uprizeos:3000").rstrip("/")
PUBLIC_UPRIZE_URL = os.environ.get("PUBLIC_UPRIZE_URL", "https://occupysaas.aitherium.com").rstrip("/")
GITHUB_REPO = os.environ.get("UPRIZE_GITHUB_REPO", "https://github.com/Aitherium/uprizeos").rstrip("/")
WORKSPACE_ID = os.environ.get("UPRIZE_WORKSPACE_ID", "ws_occupysaas")
OPENAI_BASE_URL = os.environ.get("OPENAI_BASE_URL", "").rstrip("/")
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "").strip()
UPRIZE_MODEL = os.environ.get("UPRIZE_MODEL", "").strip()
STATE_DIR = Path(os.environ.get("URBOT_STATE_DIR", "/data"))
CLAIMS_FILE = STATE_DIR / "claims.json"

BLOCKED_PROVIDER_RE = re.compile(
    r"(?:^|[:/_.\-\s])(?:anthropic|claude(?:v?\d|$|[:/_.\-\s]))|api\.anthropic\.com",
    re.I,
)
NON_CHAT_MODEL_RE = re.compile(
    r"(?:embed|whisper|tts|chatterbox|kokoro|sana|flux|dall-e|image-gen)",
    re.I,
)
_CACHED_DISCOVERED_MODEL: tuple[str, float] | None = None


def _is_blocked_provider(value: str) -> bool:
    return bool(BLOCKED_PROVIDER_RE.search(value or ""))


async def resolve_urbot_model(client: httpx.AsyncClient, headers: dict[str, str]) -> str | None:
    global _CACHED_DISCOVERED_MODEL
    if _is_blocked_provider(OPENAI_BASE_URL):
        return None
    if UPRIZE_MODEL:
        if _is_blocked_provider(UPRIZE_MODEL):
            return None
        if not NON_CHAT_MODEL_RE.search(UPRIZE_MODEL):
            return UPRIZE_MODEL
    now = time.monotonic()
    if _CACHED_DISCOVERED_MODEL and now < _CACHED_DISCOVERED_MODEL[1]:
        return _CACHED_DISCOVERED_MODEL[0]
    try:
        root = re.sub(r"/v1/?$", "", OPENAI_BASE_URL, flags=re.I).rstrip("/")
        resp = await client.get(f"{root}/v1/models", headers=headers, timeout=4.0)
        if resp.status_code == 200:
            data = resp.json().get("data") or []
            ids = [
                str(m.get("id", "")).strip()
                for m in data
                if isinstance(m, dict)
                and m.get("id")
                and (m.get("aither") or {}).get("available", True) is not False
            ]
            ids = [
                mid
                for mid in ids
                if mid
                and not mid.lower().startswith(("byok:", "byok/"))
                and not _is_blocked_provider(mid)
                and not NON_CHAT_MODEL_RE.search(mid)
            ]
            ids.sort(key=lambda mid: 0 if re.match(r"^(?:aithercore|aitherbits|aitherzeal|bonsai2)", mid, re.I) else 1)
            if ids:
                _CACHED_DISCOVERED_MODEL = (ids[0], now + 30.0)
                return ids[0]
    except Exception:
        pass
    return None

ISSUE_URL_RE = re.compile(
    r"^https://github\.com/(Aitherium/uprizeos|occupysaas/[a-zA-Z0-9._-]+)/issues/(\d+)(?:[#?].*)?$"
)
HANDLE_RE = re.compile(r"^[a-zA-Z0-9_-]{1,39}$")

SYSTEM_PROMPT = (
    "You are urbot, the open-source OccupySaaS & UprizeOS Discord assistant (Apache-2.0). "
    f"Workspace: {PUBLIC_UPRIZE_URL}/ · Repo: {GITHUB_REPO}. "
    "Be concise, practical, and developer-focused. Never claim an external change is live without proof."
)


def _load_claims() -> dict[str, Any]:
    if not CLAIMS_FILE.exists():
        return {}
    try:
        return json.loads(CLAIMS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_claims(data: dict[str, Any]) -> None:
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    CLAIMS_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")


class UrbotClient(discord.Client):
    def __init__(self) -> None:
        intents = discord.Intents.default()
        intents.message_content = bool(os.environ.get("URBOT_MESSAGE_CONTENT", "1") == "1")
        super().__init__(intents=intents)
        self.tree = app_commands.CommandTree(self)

    async def setup_hook(self) -> None:
        guild_id = os.environ.get("DISCORD_GUILD_ID", "").strip()
        if guild_id.isdigit():
            guild = discord.Object(id=int(guild_id))
            self.tree.copy_global_to(guild=guild)
            await self.tree.sync(guild=guild)
        else:
            await self.tree.sync()

    async def on_message(self, message: discord.Message) -> None:
        if message.author.bot or not self.user or self.user not in message.mentions:
            return
        prompt = re.sub(rf"<@!?{self.user.id}>", "", message.content).strip()
        if not prompt:
            await message.reply("Try `/uprize onboard`, `/uprize status`, or `/uprize build-ui <prompt>`.")
            return
        if not OPENAI_BASE_URL:
            await message.reply(
                f"`OPENAI_BASE_URL` is unset on this urbot instance. Use `/uprize build-ui` or open {PUBLIC_UPRIZE_URL}/."
            )
            return
        headers = {"Content-Type": "application/json"}
        if OPENAI_API_KEY:
            headers["Authorization"] = f"Bearer {OPENAI_API_KEY}"
        async with message.channel.typing():
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    model_id = await resolve_urbot_model(client, headers)
                    if not model_id:
                        await message.reply("No non-blocked chat model discovered on `OPENAI_BASE_URL/v1/models` (or `UPRIZE_MODEL` is blocked).")
                        return
                    root = re.sub(r"/v1/?$", "", OPENAI_BASE_URL, flags=re.I).rstrip("/")
                    resp = await client.post(
                        f"{root}/v1/chat/completions",
                        headers=headers,
                        json={
                            "model": model_id,
                            "messages": [
                                {"role": "system", "content": SYSTEM_PROMPT},
                                {"role": "user", "content": prompt[:1200]},
                            ],
                            "max_tokens": 500,
                        },
                    )
                    resp.raise_for_status()
                    text = resp.json()["choices"][0]["message"]["content"].strip()
                    await message.reply(text[:1900])
            except Exception as exc:
                await message.reply(f"LLM backend error: `{type(exc).__name__}: {exc}`"[:400])


bot = UrbotClient()
uprize_group = app_commands.Group(name="uprize", description="UprizeOS & OccupySaaS developer tools")


@uprize_group.command(name="onboard", description="Get self-service UprizeOS + OccupySaaS setup commands")
@app_commands.choices(
    track=[
        app_commands.Choice(name="Core OS / Web", value="core"),
        app_commands.Choice(name="ZeroAuthy (Go)", value="zeroauthy"),
        app_commands.Choice(name="SalesCompel (CRM)", value="salescompel"),
        app_commands.Choice(name="AI Agent Packs", value="agents"),
    ]
)
async def cmd_onboard(
    interaction: discord.Interaction,
    track: app_commands.Choice[str] | None = None,
    github: str = "",
) -> None:
    tr = track.value if track else "core"
    gh = github.strip().lstrip("@")
    gh = gh if HANDLE_RE.match(gh) else ""
    qs = f"os=linux&workspace={WORKSPACE_ID}&track={tr}" + (f"&github={gh}" if gh else "")
    qs_win = f"os=windows&workspace={WORKSPACE_ID}&track={tr}" + (f"&github={gh}" if gh else "")
    msg = "\n".join([
        f"**UprizeOS × OccupySaaS Dev Onboarding** (`{WORKSPACE_ID}` · track: `{tr}`)",
        f"• **Workspace UI:** {PUBLIC_UPRIZE_URL}/",
        f"• **Open-Source Repo (Apache-2.0):** {GITHUB_REPO}",
        f"• **Linux / macOS:**\n```sh\ncurl -fsSL '{PUBLIC_UPRIZE_URL}/api/uprize/bootstrap?{qs}' | sh\n```",
        f"• **Windows PowerShell:**\n```powershell\nirm '{PUBLIC_UPRIZE_URL}/api/uprize/bootstrap?{qs_win}' | iex\n```",
        f"• **Docker (UprizeOS + urbot):**\n```sh\ngit clone {GITHUB_REPO}.git && cd uprizeos && docker compose up --build\n```",
    ])
    await interaction.response.send_message(msg, ephemeral=True)


@uprize_group.command(name="status", description="Live health check for UprizeOS & GitHub repo")
async def cmd_status(interaction: discord.Interaction) -> None:
    await interaction.response.defer(thinking=True)
    targets = [
        ("Local UprizeOS Shell", f"{UPRIZE_URL}/api/activity-rings"),
        ("OccupySaaS Workspace", PUBLIC_UPRIZE_URL),
        ("GitHub OSS Repo", GITHUB_REPO),
    ]
    rows: list[str] = []
    up = 0
    async with httpx.AsyncClient(timeout=6.0, follow_redirects=True) as client:
        for label, url in targets:
            try:
                r = await client.get(url)
                ok = 200 <= r.status_code < 400
                if ok:
                    up += 1
                rows.append(f"• **{label}**: `{'UP' if ok else 'DOWN'}` (HTTP `{r.status_code}` — {url})")
            except Exception as exc:
                rows.append(f"• **{label}**: `DOWN` (`{type(exc).__name__}` — {url})")
    await interaction.followup.send(f"**urbot Status** — `{up}/{len(targets)}` healthy\n\n" + "\n".join(rows))


@uprize_group.command(name="build-ui", description="Compile a live dynamic A2UI v0.9 app window in UprizeOS")
async def cmd_build_ui(interaction: discord.Interaction, prompt: str, verb: str = "") -> None:
    await interaction.response.defer(thinking=True)
    payload: dict[str, Any] = {"prompt": prompt[:400]}
    if verb:
        payload["verb"] = verb.strip().lower()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            r = await client.post(f"{UPRIZE_URL}/api/uprize/generate-ui", json=payload)
            data = r.json()
    except Exception as exc:
        await interaction.followup.send(f"A2UI compile failed: `{type(exc).__name__}: {exc}`")
        return
    if not data.get("ok"):
        await interaction.followup.send(f"A2UI compile rejected: `{data.get('error', 'unknown')}`")
        return
    actions = data.get("actions") or []
    hotkeys = ", ".join(f"`F{i+1} {a.get('label', 'act')}`" for i, a in enumerate(actions[:6]))
    launch_url = f"{PUBLIC_UPRIZE_URL}/?prompt={urllib.parse.quote(prompt[:200])}"
    await interaction.followup.send(
        "\n".join([
            f"**A2UI v0.9 Window Compiled:** `{data.get('title', 'Dynamic App')}`",
            f"• **Engine:** `{data.get('engine')}` · **Verb:** `{data.get('verb')}`",
            f"• **Projected Hotkeys:** {hotkeys or 'none'}",
            f"• **Launch Live:** {launch_url}",
        ])
    )


@uprize_group.command(name="claim", description="Record a claim on an OccupySaaS or Aitherium/uprizeos issue")
async def cmd_claim(interaction: discord.Interaction, issue_url: str, github: str = "") -> None:
    m = ISSUE_URL_RE.match(issue_url.strip())
    if not m:
        await interaction.response.send_message(
            "Only GitHub issues under `Aitherium/uprizeos` or `occupysaas/*` are accepted.",
            ephemeral=True,
        )
        return
    repo_slug, num = m.group(1), m.group(2)
    key = f"{repo_slug}#{num}"
    claims = _load_claims()
    existing = claims.get(key)
    uid = str(interaction.user.id)
    if isinstance(existing, dict) and existing.get("user_id") != uid:
        await interaction.response.send_message(
            f"`{key}` is already claimed by <@{existing['user_id']}>.",
            ephemeral=True,
        )
        return
    gh = github.strip().lstrip("@")
    gh = gh if HANDLE_RE.match(gh) else ""
    claims[key] = {"repo": repo_slug, "issue": int(num), "url": issue_url.strip(), "user_id": uid, "github": gh, "ts": int(time.time())}
    _save_claims(claims)
    who = f"<@{uid}>" + (f" (`@{gh}`)" if gh else "")
    await interaction.response.send_message(
        f"**Issue Claim Recorded:** `{key}` → {who}\n• {issue_url.strip()}\n• Comment `claiming` on the GitHub issue to confirm with maintainers."
    )


bot.tree.add_command(uprize_group)


def main() -> None:
    token = os.environ.get("DISCORD_BOT_TOKEN", "").strip()
    if not token:
        raise SystemExit("ERROR: DISCORD_BOT_TOKEN env var is required to run urbot.")
    bot.run(token)


if __name__ == "__main__":
    main()
