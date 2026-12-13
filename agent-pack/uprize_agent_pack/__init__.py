"""Clean-room vendor-neutral UprizeOS Agent Pack (Apache-2.0).

Drives any running UprizeOS instance via standard HTTP + OpenAI-compatible APIs.
"""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from typing import Any

DEFAULT_UPRIZE_URL = os.environ.get("UPRIZE_URL", "http://127.0.0.1:3000").rstrip("/")
DEFAULT_OPENAI_BASE = os.environ.get("OPENAI_BASE_URL", "").rstrip("/")

SHELL_PATTERNS: list[tuple[re.Pattern[str], str, dict[str, Any]]] = [
    (re.compile(r"\b(open|show)\s+(planet\s+)?earth\b|\bglobe\b", re.I), "workspace", {"workspace": 2}),
    (re.compile(r"\b(open|show)\s+(agent\s+)?swarm\b|\bagents\b", re.I), "workspace", {"workspace": 3}),
    (re.compile(r"\b(open|launch)\s+terminal\b|\bshell\b", re.I), "window", {"window": "terminal"}),
    (re.compile(r"\b(open|launch)\s+browser\b", re.I), "window", {"window": "browser"}),
    (re.compile(r"\b(open|launch)\s+files?\b", re.I), "window", {"window": "files"}),
    (re.compile(r"\b(open|launch)\s+settings?\b", re.I), "window", {"window": "settings"}),
    (re.compile(r"\brolodex\b", re.I), "overlay", {"overlay": "rolodex"}),
    (re.compile(r"\bradial\b|\bquick\s+menu\b", re.I), "overlay", {"overlay": "radial"}),
    (re.compile(r"\bzen\s+mode\b", re.I), "mode", {"mode": "zen"}),
    (re.compile(r"\bpower\s+mode\b", re.I), "mode", {"mode": "power"}),
]


def route_voice_command(utterance: str) -> dict[str, Any]:
    """Deterministically route a voice/keyboard utterance to an OS shell action or A2UI app."""
    text = (utterance or "").strip()
    if not text:
        return {"matched": False, "kind": "noop", "utterance": ""}
    for pattern, kind, payload in SHELL_PATTERNS:
        if pattern.search(text):
            return {"matched": True, "kind": kind, "payload": payload, "utterance": text}
    return {
        "matched": False,
        "kind": "generate_ui",
        "payload": {"prompt": text},
        "utterance": text,
    }


def generate_ui(
    prompt: str,
    verb: str | None = None,
    uprize_url: str = DEFAULT_UPRIZE_URL,
    timeout: float = 10.0,
) -> dict[str, Any]:
    """Call POST /api/uprize/generate-ui on a running UprizeOS server."""
    payload: dict[str, Any] = {"prompt": prompt}
    if verb:
        payload["verb"] = verb
    req = urllib.request.Request(
        f"{uprize_url.rstrip('/')}/api/uprize/generate-ui",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def check_health(
    uprize_url: str = DEFAULT_UPRIZE_URL,
    openai_base_url: str = DEFAULT_OPENAI_BASE,
    timeout: float = 5.0,
) -> dict[str, Any]:
    """Probe the UprizeOS web shell and optional OpenAI-compatible LLM server."""
    result: dict[str, Any] = {"uprize_ui": False, "openai_backend": None}
    try:
        req = urllib.request.Request(f"{uprize_url.rstrip('/')}/api/activity-rings", method="GET")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            result["uprize_ui"] = resp.status == 200
    except Exception as exc:
        result["uprize_ui_error"] = str(exc)

    if openai_base_url:
        try:
            req = urllib.request.Request(f"{openai_base_url.rstrip('/')}/v1/models", method="GET")
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                result["openai_backend"] = resp.status == 200
        except Exception as exc:
            result["openai_backend"] = False
            result["openai_backend_error"] = str(exc)
    return result
