"""Clean-room vendor-neutral UprizeOS Agent Pack (Apache-2.0).

Drives any running UprizeOS instance via standard HTTP + OpenAI-compatible APIs,
with bounded `aither.context.v1` envelopes, optimized `aither.model_route.v1`
selection, and read-back verified `aither.os_control.v1` dispatch.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import time
import urllib.error
import urllib.request
from typing import Any

from .model_router import (
    classify_prompt_task,
    execute_with_fallback,
    is_blocked_provider,
    is_non_chat_model,
    rank_models_for_task,
    reset_router_state,
    select_model_route,
)

DEFAULT_UPRIZE_URL = os.environ.get("UPRIZE_URL", "http://127.0.0.1:3000").rstrip("/")
DEFAULT_OPENAI_BASE = os.environ.get("OPENAI_BASE_URL", "").rstrip("/")
DEFAULT_DESKTOP_47936_URL = os.environ.get("AITHER_OS_CONTROL_URL", "http://127.0.0.1:47936").rstrip("/")

BLOCKED_CONTROL_SCOPES = frozenset({"firewall_disable", "firewall"})

_SECRET_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----"), "[REDACTED:PEM_KEY]"),
    (re.compile(r"(?<![A-Za-z0-9])(?:AKIA|ASIA)[0-9A-Z]{16}\b"), "[REDACTED:AWS_KEY]"),
    (re.compile(r"(?<![A-Za-z0-9])(?:(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{16,255}|github_pat_[A-Za-z0-9_]{20,255})\b"), "[REDACTED:GITHUB_TOKEN]"),
    (re.compile(r"(?<![A-Za-z0-9])xox[baprs]-[A-Za-z0-9-]{10,128}\b"), "[REDACTED:SLACK_TOKEN]"),
    (re.compile(r"(?<![A-Za-z0-9])AIza[0-9A-Za-z\-_]{20,64}\b"), "[REDACTED:API_KEY]"),
    (re.compile(r"(?<![A-Za-z0-9])sk-(?:proj-|live-|test-)?[A-Za-z0-9_\-]{16,128}\b"), "[REDACTED:SECRET_KEY]"),
    (re.compile(r"\b(?:Bearer\s+)?eyJ[A-Za-z0-9_\-]{8,}\.eyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\b"), "[REDACTED:JWT]"),
    (re.compile(r"""\b(password|passwd|passphrase|secret|api_key|apikey|access_token|refresh_token|private_key)(?:\\?['"])?\s*[:=]\s*(?:\\"(?:[^"\\\r\n]|\\[^"\r\n])*\\"|\\'(?:[^'\\\r\n]|\\[^'\r\n])*\\'|"(?:[^"\\\r\n]|\\.)*"|'(?:[^'\\\r\n]|\\.)*')""", re.I), r"\1=[REDACTED]"),
    (re.compile(r"\b(password|passwd|passphrase|secret|api_key|apikey|access_token|refresh_token|private_key)(?:\\?['\"])?\s*[:=]\s*((?:\\?['\"])?)[^\s'\"\n,}\]]{4,}\2", re.I), r"\1=[REDACTED]"),
    (re.compile(r"""\b(password|passwd|passphrase|secret|api_key|apikey|access_token|refresh_token|private_key)(?:\\?['"])?\s*[:=]\s*(?:\\?['"])[^\r\n]+""", re.I), r"\1=[REDACTED]"),
]

_SENSITIVE_WINDOW_RE = re.compile(
    r"zeroauthy|authenticator|keepass|1password|bitwarden|vault|lockbox|proton\s*pass|password|private\s+key|totp|2fa|\.env",
    re.I,
)

# Canonical 4-workspace mapping:
#   1 = Swarm, 2 = Agents Working (BeadSpace), 3 = Planet Earth 3D Globe, 4 = Dynamic AI Apps
SHELL_PATTERNS: list[tuple[re.Pattern[str], str, dict[str, Any]]] = [
    (re.compile(r"\b(?:open|show|switch\s+to)\s+(?:the\s+)?(?:swarm|home\s+swarm)\b|^workspace\s+1$", re.I), "workspace", {"workspace": 1}),
    (re.compile(r"\b(?:open|show)\s+(?:agent\s+swarm|agents(?:\s+working)?|beadspace)\b|^workspace\s+2$", re.I), "workspace", {"workspace": 2}),
    (re.compile(r"\b(?:open|show)\s+(?:planet\s+)?earth\b|\bglobe\b|^workspace\s+3$", re.I), "workspace", {"workspace": 3}),
    (re.compile(r"\b(?:open|show)\s+(?:dynamic\s+)?ai\s+apps\b|^workspace\s+4$", re.I), "workspace", {"workspace": 4}),
    (re.compile(r"\b(?:open|launch|show)\s+(?:workos|enterprise(?:\s+identity|\s+trust)?)\b", re.I), "window", {"window": "workos"}),
    (re.compile(r"\b(?:open|launch|show)\s+(?:salescompel|sales\s*compel|crm)\b", re.I), "window", {"window": "salescompel"}),
    (re.compile(r"\b(?:open|launch|show)\s+(?:zeroauthy|zero\s*authy)\b", re.I), "window", {"window": "zeroauthy"}),
    (re.compile(r"\b(?:open|launch|show)\s+(?:proton(?:\s+suite|\s+mail|\s+pass|\s+drive|\s+vpn)?)\b", re.I), "window", {"window": "proton"}),
    (re.compile(r"\b(open|launch)\s+terminal\b|\bshell\b", re.I), "window", {"window": "terminal"}),
    (re.compile(r"\b(open|launch)\s+browser\b", re.I), "window", {"window": "browser"}),
    (re.compile(r"\b(open|launch)\s+files?\b", re.I), "window", {"window": "files"}),
    (re.compile(r"\b(open|launch)\s+settings?\b", re.I), "window", {"window": "settings"}),
    (re.compile(r"\brolodex\b", re.I), "overlay", {"overlay": "rolodex"}),
    (re.compile(r"\bradial\b|\bquick\s+menu\b", re.I), "overlay", {"overlay": "radial"}),
    (re.compile(r"\bzen\s+mode\b", re.I), "mode", {"mode": "zen"}),
    (re.compile(r"\bpower\s+mode\b", re.I), "mode", {"mode": "power"}),
]


_ZERO_WIDTH_BIDI_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad]")
_CTRL_SPACE_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")

_CONTROL_STATE_MAP: dict[str, tuple[str, tuple[str | tuple[str, ...], ...]]] = {
    "audio.volume.set": ("level", ("audio_volume", ("audio", "volume"), "volume")),
    "audio.volume.mute": ("muted", ("audio_muted", ("audio", "muted"), "muted")),
    "audio.mic.mute": ("muted", ("mic_muted", ("audio", "mic_muted"))),
    "display.brightness.set": ("level", ("display_brightness", ("display", "brightness"), "brightness")),
    "display.nightlight.set": ("enabled", ("nightlight", ("display", "nightlight"))),
    "display.theme.set": ("theme", ("theme", ("display", "theme"))),
    "display.xr.toggle": ("enabled", ("xr_enabled", ("display", "xr_enabled"))),
    "ui.reduce_motion.set": ("enabled", ("reduce_motion", ("motion", "reduce_motion"))),
    "power.calm.set": ("enabled", ("calm_enabled", ("calm", "enabled"))),
    "power.dnd.set": ("enabled", ("dnd_enabled", ("power", "dnd"), "dnd")),
    "power.stay_awake.set": ("enabled", ("stay_awake", ("power", "stay_awake"))),
    "net.wifi.set": ("enabled", ("wifi_enabled", ("net", "wifi_enabled"))),
    "net.bluetooth.set": ("enabled", ("bluetooth_enabled", ("net", "bluetooth_enabled"))),
    "voice.tts.set": ("enabled", ("tts_enabled", ("voice", "tts_enabled"))),
    "os.tier": ("tier", ("os_tier", "stage")),
    "model.routing_mode": ("routing_mode", ("routing_mode",)),
    "model.posture": ("posture", ("posture", "current", "recommended")),
}


def _normalize_control_text(raw: str) -> str:
    stripped = _ZERO_WIDTH_BIDI_RE.sub("", str(raw or ""))
    return _CTRL_SPACE_RE.sub(" ", stripped)


def _lookup_state_value(state_doc: dict[str, Any], paths: tuple[str | tuple[str, ...], ...]) -> Any:
    for path in paths:
        if isinstance(path, str):
            if path in state_doc and state_doc[path] is not None:
                return state_doc[path]
        else:
            cur: Any = state_doc
            found = True
            for part in path:
                if not isinstance(cur, dict) or part not in cur:
                    found = False
                    break
                cur = cur[part]
            if found and cur is not None:
                return cur
    return None


def scrub_sensitive_text(raw: str, max_chars: int = 4000) -> str:
    out = _normalize_control_text(raw)
    for pat, repl in _SECRET_PATTERNS:
        out = pat.sub(repl, out)
    out = re.sub(r"[ \t]{2,}", " ", out).strip()
    return out[:max_chars] if max_chars > 0 else out


def build_context_envelope(
    *,
    session_id: str = "py_agent",
    os_tier: str = "uprizeos",
    workspace_id: int = 1,
    active_window: dict[str, Any] | None = None,
    active_verb: str = "watch",
    recent_steps: list[dict[str, Any]] | None = None,
    max_tokens: int = 750,
) -> dict[str, Any]:
    win = dict(active_window or {"id": "desktop", "title": "Desktop", "app_id": "desktop", "backend": "desktop"})
    raw_app_id = str(win.get("app_id", "desktop"))
    raw_title = str(win.get("title", "Desktop"))
    norm_combined = _normalize_control_text(f"{raw_app_id} {raw_title}")
    sensitive = bool(win.get("sensitive")) or bool(_SENSITIVE_WINDOW_RE.search(norm_combined))
    clean_app_id = scrub_sensitive_text(raw_app_id, 64) or "desktop"
    clean_id = scrub_sensitive_text(str(win.get("id", "desktop")), 64) or "desktop"
    clean_win = {
        "id": clean_id,
        "app_id": clean_app_id,
        "backend": str(win.get("backend", "desktop")),
        "sensitive": sensitive,
        "title": "[REDACTED]" if sensitive else scrub_sensitive_text(raw_title, 140),
    }

    bounded_steps: list[dict[str, str]] = []
    for s in (recent_steps or [])[-6:]:
        if not isinstance(s, dict):
            continue
        summary = scrub_sensitive_text(str(s.get("summary", "")), 200)
        if summary:
            bounded_steps.append({
                "at": str(s.get("at") or time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())),
                "kind": str(s.get("kind") or "action"),
                "summary": summary,
            })

    summary_raw = " | ".join(
        p
        for p in [
            f"tier={os_tier} ws={workspace_id} verb={active_verb}",
            f"window={clean_win['app_id']}:{clean_win['title']}",
            ("steps=" + " -> ".join(f"[{s['kind']}] {s['summary']}" for s in bounded_steps)) if bounded_steps else "",
        ]
        if p
    )
    summary = scrub_sensitive_text(summary_raw, 4000)
    digest = hashlib.sha256(
        json.dumps({"w": clean_win, "ws": workspace_id, "s": bounded_steps, "sum": summary}, sort_keys=True).encode("utf-8")
    ).hexdigest()[:16]

    return {
        "schema": "aither.context.v1",
        "session_id": scrub_sensitive_text(session_id, 64) or "py_agent",
        "envelope_id": f"env_{int(time.time() * 1000)}",
        "os_tier": os_tier,
        "workspace_id": workspace_id if workspace_id in {1, 2, 3, 4} else 1,
        "active_window": clean_win,
        "active_verb": scrub_sensitive_text(active_verb, 32) or "watch",
        "recent_steps": bounded_steps,
        "token_budget": {"max_tokens": max_tokens, "used_tokens": min(max_tokens, max(1, len(summary) // 4))},
        "privacy_tier": "tenant_audit_scoped",
        "pins": {"window_id": "", "frozen": False, "notes": []},
        "context_summary": summary,
        "content_hash": f"sha256:{digest}",
        "scrubbed": True,
        "updated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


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


def _fetch_json_dict(req: urllib.request.Request, *, timeout: float) -> tuple[dict[str, Any] | None, str | None]:
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            doc = json.loads(raw)
    except urllib.error.HTTPError as exc:
        return None, f"HTTP {exc.code}: {exc.reason}"
    except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError, ValueError) as exc:
        return None, str(exc) or "Invalid JSON response"
    if not isinstance(doc, dict):
        return None, "Expected JSON object response"
    return doc, None


def dispatch_os_control(
    control_id: str,
    params: dict[str, Any] | None = None,
    *,
    desktop_url: str = DEFAULT_DESKTOP_47936_URL,
    tier: str = "uprizeos",
    source: str = "agent",
    timeout: float = 4.0,
) -> dict[str, Any]:
    """Apply an OS control to :47936/os/control and perform an immediate /os/state read-back."""
    cid = str(control_id or "").strip()
    if not cid:
        return {"ok": False, "applied": False, "read_back_match": False, "error": "control_id is required"}
    if cid in BLOCKED_CONTROL_SCOPES or cid.startswith("firewall"):
        return {"ok": False, "applied": False, "read_back_match": False, "error": f"Blocked control scope: {cid}"}

    base = desktop_url.rstrip("/")
    expected = dict(params or {})

    pre_state: dict[str, Any] | None = None
    if cid in {"audio.volume.step", "display.brightness.step"}:
        pre_req = urllib.request.Request(f"{base}/os/state", headers={"Accept": "application/json"}, method="GET")
        pre_state, pre_err = _fetch_json_dict(pre_req, timeout=timeout)
        if pre_err is not None or pre_state is None:
            return {
                "ok": False,
                "schema": "aither.os_control.v1",
                "control_id": cid,
                "applied": False,
                "read_back_match": False,
                "verified_state": {},
                "error": f"Pre-read failed: {pre_err or 'invalid JSON'}",
            }

    payload = {"control_id": cid, "params": expected, "tier": tier, "source": source}
    req = urllib.request.Request(
        f"{base}/os/control",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    ctrl_doc, ctrl_err = _fetch_json_dict(req, timeout=timeout)
    if ctrl_err is not None or ctrl_doc is None:
        return {
            "ok": False,
            "schema": "aither.os_control.v1",
            "control_id": cid,
            "applied": False,
            "read_back_match": False,
            "verified_state": {},
            "error": ctrl_err or "Invalid JSON response",
        }

    state_req = urllib.request.Request(f"{base}/os/state", headers={"Accept": "application/json"}, method="GET")
    state_doc, state_err = _fetch_json_dict(state_req, timeout=timeout)
    if state_err is not None or state_doc is None:
        return {
            "ok": False,
            "schema": "aither.os_control.v1",
            "control_id": cid,
            "applied": bool(ctrl_doc.get("applied", True)),
            "read_back_match": False,
            "receipt_id": ctrl_doc.get("receipt_id", ""),
            "verified_state": {},
            "error": f"Read-back failed: {state_err or 'invalid JSON'}",
        }

    match = True
    if cid == "audio.volume.step" and pre_state is not None:
        base_vol = _lookup_state_value(pre_state, ("audio_volume", ("audio", "volume"), "volume"))
        if base_vol is None:
            match = False
        else:
            target = max(0, min(100, int(round(float(base_vol) + float(expected.get("delta", 10))))))
            observed = _lookup_state_value(state_doc, ("audio_volume", ("audio", "volume"), "volume"))
            match = observed == target
    elif cid == "display.brightness.step" and pre_state is not None:
        base_br = _lookup_state_value(pre_state, ("display_brightness", ("display", "brightness"), "brightness"))
        if base_br is None:
            match = False
        else:
            target = max(0, min(100, int(round(float(base_br) + float(expected.get("delta", 10))))))
            observed = _lookup_state_value(state_doc, ("display_brightness", ("display", "brightness"), "brightness"))
            match = observed == target
    elif cid == "power.lock":
        match = _lookup_state_value(state_doc, ("locked", ("power", "locked"))) is True
    elif cid in _CONTROL_STATE_MAP:
        param_key, state_paths = _CONTROL_STATE_MAP[cid]
        alt_keys = (param_key, "volume", "brightness", "value") if param_key == "level" else (param_key,)
        exp_val = None
        has_exp = False
        for ak in alt_keys:
            if ak in expected:
                exp_val = expected[ak]
                has_exp = True
                break
        if has_exp:
            observed = _lookup_state_value(state_doc, state_paths)
            match = observed is not None and observed == exp_val
    elif expected:
        for k, v in expected.items():
            if k not in state_doc or state_doc[k] != v:
                match = False
                break

    return {
        "ok": bool(ctrl_doc.get("ok", True)) and match,
        "schema": "aither.os_control.v1",
        "control_id": cid,
        "applied": bool(ctrl_doc.get("applied", True)),
        "read_back_match": match,
        "receipt_id": ctrl_doc.get("receipt_id", ""),
        "verified_state": state_doc,
    }


def generate_ui(
    prompt: str,
    verb: str | None = None,
    uprize_url: str = DEFAULT_UPRIZE_URL,
    timeout: float = 10.0,
    context: dict[str, Any] | None = None,
    task_class: str | None = None,
) -> dict[str, Any]:
    """Call POST /api/uprize/generate-ui with bounded context and task-class routing hint."""
    payload: dict[str, Any] = {
        "prompt": scrub_sensitive_text(prompt, 600),
        "taskClass": task_class or classify_prompt_task(prompt),
    }
    if verb:
        payload["verb"] = verb
    if context is not None:
        payload["contextEnvelope"] = context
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

    if openai_base_url and not is_blocked_provider(openai_base_url):
        try:
            req = urllib.request.Request(f"{openai_base_url.rstrip('/')}/v1/models", method="GET")
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                result["openai_backend"] = resp.status == 200
        except Exception as exc:
            result["openai_backend"] = False
            result["openai_backend_error"] = str(exc)
    return result


__all__ = [
    "BLOCKED_CONTROL_SCOPES",
    "DEFAULT_DESKTOP_47936_URL",
    "DEFAULT_OPENAI_BASE",
    "DEFAULT_UPRIZE_URL",
    "SHELL_PATTERNS",
    "build_context_envelope",
    "check_health",
    "classify_prompt_task",
    "dispatch_os_control",
    "execute_with_fallback",
    "generate_ui",
    "is_blocked_provider",
    "is_non_chat_model",
    "rank_models_for_task",
    "reset_router_state",
    "route_voice_command",
    "scrub_sensitive_text",
    "select_model_route",
]
