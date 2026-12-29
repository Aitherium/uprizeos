"""Clean-room vendor-neutral Model Router (aither.model_route.v1) for uprize-agent-pack."""
from __future__ import annotations

import re
import time
from typing import Any, Callable

MODEL_ROUTE_SCHEMA_V1 = "aither.model_route.v1"
EMA_ALPHA = 0.35
LANE_COOLDOWN_S = 90.0

BLOCKED_PROVIDER_RE = re.compile(
    r"(?:^|[:/_.\-\s])(?:anthropic|claude(?:v?\d|$|[:/_.\-\s]))|api\.anthropic\.com",
    re.I,
)
NON_CHAT_MODEL_RE = re.compile(
    r"(?:embed|whisper|tts|chatterbox|kokoro|sana|flux|dall-e|image-gen)",
    re.I,
)

TASK_CLASS_SPECS: dict[str, dict[str, Any]] = {
    "quick_control": {
        "latency_budget_ms": 300,
        "preferred": ("bonsai2-4b", "aitherbits-4b-v3-omni", "aithercore-14b-omni"),
    },
    "voice_turn": {
        "latency_budget_ms": 450,
        "preferred": ("bonsai2-4b", "aitherbits-4b-v3-omni", "aithercore-14b-omni"),
    },
    "ui_synthesis": {
        "latency_budget_ms": 2500,
        "preferred": ("aithercore-14b-omni", "aitherzeal-35b", "aither-fusion-balanced"),
    },
    "vision_grounding": {
        "latency_budget_ms": 2500,
        "preferred": ("aitherbits-4b-v3-omni", "aithercore-14b-omni", "aitherzeal-35b"),
    },
    "deep_reasoning": {
        "latency_budget_ms": 4000,
        "preferred": ("aitherzeal-35b-engineer-mixed", "aitherzeal-35b", "aither-fusion-balanced", "deepseek-v4-flash-pool"),
    },
}

_LANE_EMA_MS: dict[str, float] = {}
_LANE_COOLDOWN_UNTIL: dict[str, float] = {}


def is_blocked_provider(value: str | None) -> bool:
    return bool(BLOCKED_PROVIDER_RE.search(str(value or "")))


def is_non_chat_model(model_id: str | None) -> bool:
    return bool(NON_CHAT_MODEL_RE.search(str(model_id or "")))


def normalize_openai_root(raw: str) -> str:
    return re.sub(r"/+$", "", re.sub(r"/v1/?$", "", str(raw or "").strip(), flags=re.I))


def normalize_task_class(raw: str | None) -> str:
    s = str(raw or "").strip().lower()
    if s in {"quick_control", "control", "os_control"}:
        return "quick_control"
    if s in {"voice_turn", "voice", "stt_intent"}:
        return "voice_turn"
    if s in {"deep_reasoning", "reasoning", "enterprise_reasoning"}:
        return "deep_reasoning"
    if s in {"vision_grounding", "vision", "grounding"}:
        return "vision_grounding"
    return "ui_synthesis"


def classify_prompt_task(prompt: str, explicit_task_class: str | None = None) -> str:
    if explicit_task_class:
        return normalize_task_class(explicit_task_class)
    low = str(prompt or "").lower()
    if re.search(r"screenshot|vision|image|ocr|grounding|what(?:'s| is) on screen", low):
        return "vision_grounding"
    if len(low) > 260 or re.search(r"architect|analyze|audit|compliance|threat|security|forecast|multi-step|refactor", low):
        return "deep_reasoning"
    if len(low) < 48 and re.match(r"^(?:open|toggle|set|mute|volume|brightness|switch|pin|status)\b", low):
        return "quick_control"
    return "ui_synthesis"


def _lane_key(endpoint: str, model: str) -> str:
    return f"{normalize_openai_root(endpoint)}::{model.strip()}"


def is_lane_cooled(endpoint: str, model: str, now: float | None = None) -> bool:
    ts = time.monotonic() if now is None else now
    key = _lane_key(endpoint, model)
    until = _LANE_COOLDOWN_UNTIL.get(key, 0.0)
    if until <= ts:
        _LANE_COOLDOWN_UNTIL.pop(key, None)
        return False
    return True


def record_lane_result(
    endpoint: str,
    model: str,
    *,
    ok: bool,
    latency_ms: float,
    empty_output: bool = False,
    now: float | None = None,
) -> None:
    ts = time.monotonic() if now is None else now
    key = _lane_key(endpoint, model)
    if not ok or empty_output:
        _LANE_COOLDOWN_UNTIL[key] = ts + LANE_COOLDOWN_S
        return
    _LANE_COOLDOWN_UNTIL.pop(key, None)
    prev = _LANE_EMA_MS.get(key)
    clamped = max(1.0, float(latency_ms))
    _LANE_EMA_MS[key] = round(clamped if prev is None else EMA_ALPHA * clamped + (1.0 - EMA_ALPHA) * prev, 1)


def get_lane_ema_ms(endpoint: str, model: str) -> float | None:
    return _LANE_EMA_MS.get(_lane_key(endpoint, model))


def reset_router_state() -> None:
    _LANE_EMA_MS.clear()
    _LANE_COOLDOWN_UNTIL.clear()


def rank_models_for_task(models: list[str], task_class: str) -> list[str]:
    clean: list[str] = []
    seen: set[str] = set()
    for m in models:
        s = str(m or "").strip()
        if not s or s in seen or s.lower().startswith("byok:") or s.lower().startswith("byok/"):
            continue
        if is_blocked_provider(s) or is_non_chat_model(s):
            continue
        seen.add(s)
        clean.append(s)

    def score(mid: str) -> int:
        low = mid.lower()
        if low == "default":
            return 90
        if task_class in {"quick_control", "voice_turn"}:
            if "bonsai" in low:
                return 0
            if "aitherbits-4b" in low:
                return 1
            if "aithercore-14b" in low:
                return 2
            if "35b" in low or "70b" in low or "284b" in low:
                return 20
            return 8
        if task_class == "vision_grounding":
            if "aitherbits-4b" in low or "omni" in low or "vision" in low:
                return 0
            if "aithercore-14b" in low:
                return 1
            return 10
        if task_class == "deep_reasoning":
            if "aitherzeal-35b" in low or "engineer" in low or "284b" in low:
                return 0
            if "deepseek" in low or "fusion" in low:
                return 1
            if "bonsai" in low:
                return 12
            return 5
        if "aithercore-14b" in low or "aitherzeal-35b" in low:
            return 0
        if "bonsai" in low:
            return 3
        return 6

    return sorted(clean, key=score)


def select_model_route(
    task_class: str = "ui_synthesis",
    *,
    os_tier: str = "uprizeos",
    configured_base_url: str | None = None,
    configured_model: str | None = None,
    discovered_by_endpoint: dict[str, list[str]] | None = None,
    allow_local_loopback: bool = True,
    now: float | None = None,
) -> dict[str, Any]:
    tc = normalize_task_class(task_class)
    spec = TASK_CLASS_SPECS[tc]
    discovered = discovered_by_endpoint or {}
    pool: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    def push(backend_id: str, endpoint: str, model: str, tier: int, cloud_egress: bool) -> None:
        if is_blocked_provider(endpoint) or is_blocked_provider(model) or is_non_chat_model(model):
            return
        k = _lane_key(endpoint, model)
        if k in seen_keys:
            return
        seen_keys.add(k)
        pool.append({
            "backend_id": backend_id,
            "endpoint": normalize_openai_root(endpoint) if "://" in endpoint and not endpoint.startswith("deterministic://") else endpoint,
            "model": model,
            "tier": tier,
            "cloud_egress": cloud_egress,
        })

    if configured_base_url and not is_blocked_provider(configured_base_url):
        root = normalize_openai_root(configured_base_url)
        is_local = bool(re.match(r"^https?://(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$", root, re.I))
        use_configured = (
            configured_model
            and not is_blocked_provider(configured_model)
            and not is_non_chat_model(configured_model)
        )
        mods = (
            [configured_model]
            if use_configured
            else rank_models_for_task(discovered.get(root, []), tc) or list(spec["preferred"])
        )
        for m in mods[:2]:
            push("configured-local" if is_local else "configured-remote", root, m, 1 if is_local else 2, not is_local)

    if allow_local_loopback:
        fast_ep = "http://127.0.0.1:10000"
        mesh_ep = "http://127.0.0.1:8150"
        fast_mods = rank_models_for_task(discovered.get(fast_ep, []), tc) or ["aithercore-14b-omni", "bonsai2-4b"]
        mesh_mods = rank_models_for_task(discovered.get(mesh_ep, []), tc) or ["aitherzeal-35b", "aither-fusion-balanced"]
        order = [(fast_ep, "awzeal-local", 1, fast_mods), (mesh_ep, "mesh-router", 2, mesh_mods)]
        if tc == "deep_reasoning":
            order = [(mesh_ep, "mesh-router", 2, mesh_mods), (fast_ep, "awzeal-local", 1, fast_mods)]
        for ep, bid, tier, mods in order:
            for m in mods[:2]:
                push(bid, ep, m, tier, False)

    push("a2ui-compiler", "deterministic://a2ui-compiler", "deterministic-a2ui", 0, False)

    budget = spec["latency_budget_ms"]
    healthy_non_det = [
        (idx, c)
        for idx, c in enumerate(pool)
        if c["tier"] != 0 and not is_lane_cooled(c["endpoint"], c["model"], now=now)
    ]
    healthy_det = [c for c in pool if c["tier"] == 0]
    cooled = [c for c in pool if c["tier"] != 0 and is_lane_cooled(c["endpoint"], c["model"], now=now)]

    def _ema_sort_key(item: tuple[int, dict[str, Any]]) -> tuple[int, float, int]:
        idx, cand = item
        ema = get_lane_ema_ms(cand["endpoint"], cand["model"])
        if ema is None:
            return (1, 0.0, idx)
        if ema > budget:
            return (2, ema, idx)
        return (0, ema, idx)

    healthy_non_det.sort(key=_ema_sort_key)
    ordered = [c for _, c in healthy_non_det] + healthy_det + cooled
    primary = ordered[0]
    fallback_chain = [
        {
            "backend_id": c["backend_id"],
            "endpoint": c["endpoint"],
            "model": c["model"],
            "cloud_egress": c["cloud_egress"],
        }
        for c in ordered[1:]
    ]
    default_primary = pool[0] if pool else None
    primary_skipped = default_primary is not None and default_primary is not primary
    primary_cooled = bool(
        primary_skipped
        and default_primary["tier"] != 0
        and is_lane_cooled(default_primary["endpoint"], default_primary["model"], now=now)
    )
    primary_ema_demoted = primary_skipped and not primary_cooled
    default_ema = (
        get_lane_ema_ms(default_primary["endpoint"], default_primary["model"])
        if default_primary is not None
        else None
    )
    ema_ms = get_lane_ema_ms(primary["endpoint"], primary["model"])

    if primary_cooled:
        reason = f"Primary lane in 90s cooldown; routed to {primary['backend_id']}"
    elif primary["tier"] == 0:
        reason = "No remote/local inference lane configured; using deterministic fallback"
    elif primary_ema_demoted:
        detail = f"{default_ema}ms vs {budget}ms budget" if default_ema is not None else "latency preference"
        reason = f"Primary lane EMA demoted ({detail}); routed to {primary['backend_id']}"
    else:
        reason = f"Optimized for {tc} ({budget}ms budget)"

    return {
        "schema": MODEL_ROUTE_SCHEMA_V1,
        "task_class": tc,
        "os_tier": os_tier,
        "latency_budget_ms": budget,
        "selected_model": primary["model"],
        "selected_endpoint": primary["endpoint"],
        "selected_backend_id": primary["backend_id"],
        "fallback_chain": fallback_chain,
        "reason": reason,
        "fallback_used": primary_skipped or primary["tier"] == 0,
        "ema_ms": ema_ms,
        "cloud_egress": primary["cloud_egress"],
    }


def execute_with_fallback(
    decision: dict[str, Any],
    invoke: Callable[[dict[str, Any]], tuple[bool, Any, bool]],
) -> dict[str, Any]:
    """Execute an inference callable along [selected, ...fallback_chain] with EMA & cooldown."""
    candidates = [
        {
            "backend_id": decision["selected_backend_id"],
            "endpoint": decision["selected_endpoint"],
            "model": decision["selected_model"],
            "cloud_egress": decision.get("cloud_egress", False),
        },
        *decision.get("fallback_chain", []),
    ]
    attempts = 0
    for idx, cand in enumerate(candidates):
        if str(cand["endpoint"]).startswith("deterministic://"):
            return {
                "ok": False,
                "value": None,
                "attempts": attempts,
                "route": {
                    **decision,
                    "selected_model": cand["model"],
                    "selected_endpoint": cand["endpoint"],
                    "selected_backend_id": cand["backend_id"],
                    "cloud_egress": False,
                    "fallback_used": idx > 0 or decision.get("fallback_used", False),
                },
            }
        attempts += 1
        t0 = time.monotonic()
        try:
            ok, value, empty_out = invoke(cand)
        except Exception:
            ok, value, empty_out = False, None, False
        latency_ms = max(1.0, (time.monotonic() - t0) * 1000.0)
        record_lane_result(cand["endpoint"], cand["model"], ok=ok, latency_ms=latency_ms, empty_output=empty_out)
        if ok and not empty_out:
            ep = str(cand["endpoint"])
            is_loop = bool(re.match(r"^https?://(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:/|$)", ep, re.I))
            cand_egress = cand["cloud_egress"] if "cloud_egress" in cand else (not is_loop)
            return {
                "ok": True,
                "value": value,
                "attempts": attempts,
                "route": {
                    **decision,
                    "selected_model": cand["model"],
                    "selected_endpoint": cand["endpoint"],
                    "selected_backend_id": cand["backend_id"],
                    "cloud_egress": bool(cand_egress),
                    "fallback_used": idx > 0 or decision.get("fallback_used", False),
                    "ema_ms": get_lane_ema_ms(cand["endpoint"], cand["model"]),
                },
            }
    return {
        "ok": False,
        "value": None,
        "attempts": attempts,
        "route": {
            **decision,
            "selected_model": "deterministic-a2ui",
            "selected_endpoint": "deterministic://a2ui-compiler",
            "selected_backend_id": "a2ui-compiler",
            "cloud_egress": False,
            "fallback_used": True,
        },
    }
