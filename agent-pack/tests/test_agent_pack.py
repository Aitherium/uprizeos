from __future__ import annotations

import asyncio
import http.server
import importlib.util
import json
import sys
import threading
import time
import types
import unittest
from pathlib import Path

import uprize_agent_pack as pack


class _StubHandler(http.server.BaseHTTPRequestHandler):
    state = {"audio_volume": 65, "display_brightness": 80}
    last_generate_payload = None
    html_200_mode = False
    array_json_mode = False

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def do_GET(self) -> None:
        if self.path == "/os/state":
            if self.html_200_mode:
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.end_headers()
                self.wfile.write(b"<html><body>502 Bad Gateway</body></html>")
                return
            if self.array_json_mode:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(b"[]")
                return
            body = json.dumps(self.state).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self.end_headers()

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", "0") or 0)
        raw = self.rfile.read(length).decode("utf-8") if length else "{}"
        data = json.loads(raw)
        if self.path == "/os/control":
            if self.html_200_mode:
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.end_headers()
                self.wfile.write(b"<html><body>502 Bad Gateway</body></html>")
                return
            if self.array_json_mode:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(b"[]")
                return
            cid = data.get("control_id")
            params = data.get("params") or {}
            if cid == "audio.volume.set":
                # Simulate intentional mismatch when level == 99 for test coverage
                self.state["audio_volume"] = 11 if params.get("level") == 99 else params.get("level")
            elif cid == "audio.volume.mute":
                # Simulate intentional failure when utterance/tier is force_mismatch
                if data.get("tier") == "mismatch":
                    self.state["audio_muted"] = False
                else:
                    self.state["audio_muted"] = bool(params.get("muted", True))
            elif cid == "audio.volume.step":
                self.state["audio_volume"] = max(0, min(100, int(self.state.get("audio_volume", 0)) + int(params.get("delta", 10))))
            elif cid == "http500":
                self.send_response(500)
                self.end_headers()
                self.wfile.write(b"{}")
                return
            body = json.dumps({"ok": True, "applied": True, "receipt_id": "rcpt_py_1"}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == "/api/uprize/generate-ui":
            _StubHandler.last_generate_payload = data
            body = json.dumps({"ok": True, "engine": "a2ui-compiler", "title": "Test"}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self.end_headers()


class AgentPackTests(unittest.TestCase):
    def setUp(self) -> None:
        pack.reset_router_state()

    def test_workspace_and_enterprise_voice_routing(self) -> None:
        self.assertEqual(pack.route_voice_command("show planet earth")["payload"], {"workspace": 3})
        self.assertEqual(pack.route_voice_command("open agents")["payload"], {"workspace": 2})
        self.assertEqual(pack.route_voice_command("open swarm")["payload"], {"workspace": 1})
        self.assertEqual(pack.route_voice_command("open workos")["payload"], {"window": "workos"})
        self.assertEqual(pack.route_voice_command("open salescompel")["payload"], {"window": "salescompel"})
        self.assertEqual(pack.route_voice_command("open proton")["payload"], {"window": "proton"})

    def test_model_router_blocklist_ranking_and_cooldown(self) -> None:
        self.assertTrue(pack.is_blocked_provider("claude-3-5-sonnet"))
        ranked = pack.rank_models_for_task(
            ["claude-3-opus", "whisper-large", "aitherzeal-35b", "bonsai2-4b"],
            "quick_control",
        )
        self.assertEqual(ranked, ["bonsai2-4b", "aitherzeal-35b"])

        route = pack.select_model_route(
            "ui_synthesis",
            discovered_by_endpoint={
                "http://127.0.0.1:10000": ["aithercore-14b-omni"],
                "http://127.0.0.1:8150": ["aitherzeal-35b"],
            },
        )
        exec_res = pack.execute_with_fallback(
            route,
            lambda cand: (False, None, False) if "10000" in cand["endpoint"] else (True, "ok", False),
        )
        self.assertTrue(exec_res["ok"])
        self.assertEqual(exec_res["value"], "ok")
        self.assertTrue(exec_res["route"]["fallback_used"])
        self.assertIn("8150", exec_res["route"]["selected_endpoint"])

    def test_context_envelope_redacts_and_caps_steps(self) -> None:
        steps = [{"kind": "action", "summary": f"step {i} sk-proj-secret1234567890"} for i in range(10)]
        env = pack.build_context_envelope(
            workspace_id=3,
            active_window={"id": "zeroauthy", "app_id": "zeroauthy", "title": "Admin Keys"},
            recent_steps=steps,
        )
        self.assertEqual(env["schema"], "aither.context.v1")
        self.assertEqual(len(env["recent_steps"]), 6)
        self.assertTrue(env["active_window"]["sensitive"])
        self.assertEqual(env["active_window"]["title"], "[REDACTED]")
        self.assertNotIn("sk-proj-secret", env["context_summary"])

    def test_os_control_readback_and_generate_ui_over_http(self) -> None:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _StubHandler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f"http://127.0.0.1:{port}"
            ok_res = pack.dispatch_os_control("audio.volume.set", {"level": 55}, desktop_url=base)
            self.assertTrue(ok_res["ok"])
            self.assertTrue(ok_res["read_back_match"])

            bad_res = pack.dispatch_os_control("audio.volume.set", {"level": 99}, desktop_url=base)
            self.assertFalse(bad_res["ok"])
            self.assertFalse(bad_res["read_back_match"])

            blocked = pack.dispatch_os_control("firewall_disable", {}, desktop_url=base)
            self.assertFalse(blocked["ok"])

            ctx = pack.build_context_envelope(workspace_id=4)
            ui = pack.generate_ui("Build WorkOS dashboard", uprize_url=base, context=ctx, task_class="ui_synthesis")
            self.assertTrue(ui["ok"])
            self.assertEqual(_StubHandler.last_generate_payload["taskClass"], "ui_synthesis")
            self.assertEqual(_StubHandler.last_generate_payload["contextEnvelope"]["workspace_id"], 4)

            # Auditor Violation 3: non-volume state key mapping & fail-closed on mismatch / HTTP 500
            mute_ok = pack.dispatch_os_control("audio.volume.mute", {"muted": True}, desktop_url=base)
            self.assertTrue(mute_ok["ok"])
            self.assertTrue(mute_ok["read_back_match"])

            mute_bad = pack.dispatch_os_control("audio.volume.mute", {"muted": True}, desktop_url=base, tier="mismatch")
            self.assertFalse(mute_bad["ok"])
            self.assertFalse(mute_bad["read_back_match"])

            missing_key = pack.dispatch_os_control("display.nightlight.set", {"enabled": True}, desktop_url=base)
            self.assertFalse(missing_key["ok"])
            self.assertFalse(missing_key["read_back_match"])

            http_500 = pack.dispatch_os_control("http500", {"x": 1}, desktop_url=base)
            self.assertFalse(http_500["ok"])
            self.assertFalse(http_500["read_back_match"])

            step_ok = pack.dispatch_os_control("audio.volume.step", {"delta": 10}, desktop_url=base)
            self.assertTrue(step_ok["ok"])
            self.assertTrue(step_ok["read_back_match"])
        finally:
            server.shutdown()
            server.server_close()

    def test_r2_r3_hardening_in_python_pack(self) -> None:
        self.assertTrue(pack.is_blocked_provider("claude3.5-sonnet"))
        self.assertTrue(pack.is_blocked_provider("claude3-sonnet"))

        env_zw = pack.build_context_envelope(
            session_id="sess_sk-proj-secret12345678901234",
            active_window={"id": "w_AKIAIOSFODNN7EXAMPLE", "app_id": "browser", "title": "zero\u200bauthy"},
        )
        self.assertTrue(env_zw["active_window"]["sensitive"])
        self.assertEqual(env_zw["active_window"]["title"], "[REDACTED]")
        self.assertNotIn("sk-proj-", env_zw["session_id"])
        self.assertNotIn("AKIAIOSFODNN7EXAMPLE", env_zw["active_window"]["id"])

        non_chat = pack.select_model_route(
            "ui_synthesis",
            configured_base_url="http://127.0.0.1:10000",
            configured_model="whisper-large-v3",
            discovered_by_endpoint={"http://127.0.0.1:10000": ["whisper-large-v3", "aithercore-14b-omni"]},
            allow_local_loopback=False,
        )
        self.assertEqual(non_chat["selected_model"], "aithercore-14b-omni")

        from uprize_agent_pack.model_router import record_lane_result
        record_lane_result("http://127.0.0.1:10000", "aithercore-14b-omni", ok=True, latency_ms=15000.0)
        record_lane_result("http://127.0.0.1:8150", "aitherzeal-35b", ok=True, latency_ms=50.0)
        ema_route = pack.select_model_route(
            "ui_synthesis",
            discovered_by_endpoint={
                "http://127.0.0.1:10000": ["aithercore-14b-omni"],
                "http://127.0.0.1:8150": ["aitherzeal-35b"],
            },
        )
        self.assertEqual(ema_route["selected_model"], "aitherzeal-35b")

        byok_route = pack.select_model_route(
            "ui_synthesis",
            configured_base_url="https://api.example-byok.test/v1",
            configured_model="custom-byok",
            allow_local_loopback=False,
        )
        fb = pack.execute_with_fallback(byok_route, lambda _c: (False, None, False))
        self.assertFalse(fb["ok"])
        self.assertFalse(fb["route"]["cloud_egress"])
        self.assertEqual(fb["route"]["selected_model"], "deterministic-a2ui")

    def test_r3_remediation_ema_3_bucket_claudev2_and_escaped_kv_secret(self) -> None:
        self.assertTrue(pack.is_blocked_provider("claudev2"))
        self.assertTrue(pack.is_blocked_provider("claudev2.1"))
        self.assertTrue(pack.is_blocked_provider("anthropic/claudev2"))
        self.assertFalse(pack.is_blocked_provider("claudette"))

        # Escaped-quote kv_secret parity (long, short <4 chars, and spaced values)
        scrubbed_esc = pack.scrub_sensitive_text(r'{\"password\":\"secret1234\",\"api_key\":\"key_998877\"}')
        self.assertNotIn("secret1234", scrubbed_esc)
        self.assertNotIn("key_998877", scrubbed_esc)
        scrubbed_short = pack.scrub_sensitive_text(r'{\"password\":\"abc\", \"broken\":')
        self.assertNotIn("abc", scrubbed_short)
        self.assertIn("password=[REDACTED]", scrubbed_short)
        scrubbed_spaced = pack.scrub_sensitive_text(r'{\"password\":\"my secret pass\", \"broken\":')
        self.assertNotIn("my secret pass", scrubbed_spaced)
        self.assertIn("password=[REDACTED]", scrubbed_spaced)
        self.assertEqual(pack.scrub_sensitive_text("password=ok secret: "), "password=ok secret:")

    def test_unclosed_quoted_secrets_redacted_and_linear_time(self) -> None:
        unclosed_cases = [
            ('{"password":"my_unclosed_secret', "my_unclosed_secret"),
            ('{"password":"my unclosed secret', "my unclosed secret"),
            ('{"password":"abc', "abc"),
            (r'{\"password\":\"my_unclosed_secret', "my_unclosed_secret"),
            (r'{\"password\":\"my unclosed secret', "my unclosed secret"),
            (r'{\"password\":\"abc', "abc"),
            ("{'secret':'unclosed single secret", "unclosed single secret"),
            (r"{\'secret\':\'unclosed esc single", "unclosed esc single"),
        ]
        for raw, secret in unclosed_cases:
            out = pack.scrub_sensitive_text(raw)
            self.assertNotIn(secret, out, f"Secret leaked in {out!r}")
            self.assertTrue("password=[REDACTED]" in out or "secret=[REDACTED]" in out, f"Missing redaction in {out!r}")

        self.assertEqual(pack.scrub_sensitive_text('{"user":"ok","password":"abc'), '{"user":"ok","password=[REDACTED]')
        secret_then_safe = pack.scrub_sensitive_text('{"password":"s1","note":"hello')
        self.assertNotIn('"s1"', secret_then_safe)
        self.assertIn("password=[REDACTED]", secret_then_safe)
        self.assertTrue(secret_then_safe.endswith(',"note":"hello'))
        empty_then_safe = pack.scrub_sensitive_text('{"password":"","note":"hello')
        self.assertIn("password=[REDACTED]", empty_then_safe)
        self.assertTrue(empty_then_safe.endswith(',"note":"hello'))
        self.assertEqual(pack.scrub_sensitive_text('{"password":"'), '{"password":"')
        self.assertEqual(pack.scrub_sensitive_text("password=ok secret: "), "password=ok secret:")

        for huge, expected in [
            ('password="' + ("a" * 100_000), "password=[REDACTED]"),
            (r'password=\"' + ("a" * 100_000), "password=[REDACTED]"),
            ("secret='" + ("b" * 100_000), "secret=[REDACTED]"),
        ]:
            t0 = time.perf_counter()
            out = pack.scrub_sensitive_text(huge, max_chars=120_000)
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            self.assertEqual(out, expected)
            self.assertLess(elapsed_ms, 250.0, f"Expected linear-time <250ms, got {elapsed_ms:.2f}ms")

        # [60ms primary, None secondary] keeps 60ms primary without claiming '90s cooldown'
        pack.reset_router_state()
        from uprize_agent_pack.model_router import record_lane_result

        record_lane_result("http://127.0.0.1:10000", "aithercore-14b-omni", ok=True, latency_ms=60.0)
        keep_60 = pack.select_model_route(
            "ui_synthesis",
            discovered_by_endpoint={
                "http://127.0.0.1:10000": ["aithercore-14b-omni"],
                "http://127.0.0.1:8150": ["aitherzeal-35b"],
            },
        )
        self.assertEqual(keep_60["selected_model"], "aithercore-14b-omni")
        self.assertNotIn("90s cooldown", keep_60["reason"])

        # [15000ms primary, 60ms secondary] (no cooldown) emits 'Primary lane EMA demoted...'
        pack.reset_router_state()
        record_lane_result("http://127.0.0.1:10000", "aithercore-14b-omni", ok=True, latency_ms=15000.0)
        record_lane_result("http://127.0.0.1:8150", "aitherzeal-35b", ok=True, latency_ms=60.0)
        demoted = pack.select_model_route(
            "ui_synthesis",
            discovered_by_endpoint={
                "http://127.0.0.1:10000": ["aithercore-14b-omni"],
                "http://127.0.0.1:8150": ["aitherzeal-35b"],
            },
        )
        self.assertEqual(demoted["selected_model"], "aitherzeal-35b")
        self.assertIn("Primary lane EMA demoted", demoted["reason"])
        self.assertNotIn("90s cooldown", demoted["reason"])

        # Transitivity [500ms, None, 60ms] selects 60ms lane
        pack.reset_router_state()
        record_lane_result("http://127.0.0.1:10000", "aithercore-14b-omni", ok=True, latency_ms=500.0)
        record_lane_result("http://127.0.0.1:8150", "aitherzeal-35b", ok=True, latency_ms=60.0)
        transitive = pack.select_model_route(
            "ui_synthesis",
            discovered_by_endpoint={
                "http://127.0.0.1:10000": ["aithercore-14b-omni", "aitherbits-4b-v3-omni"],
                "http://127.0.0.1:8150": ["aitherzeal-35b"],
            },
        )
        self.assertEqual(transitive["selected_model"], "aitherzeal-35b")

    def test_os_control_fails_closed_on_html_200_and_non_dict_json(self) -> None:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _StubHandler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f"http://127.0.0.1:{port}"
            _StubHandler.html_200_mode = True
            _StubHandler.array_json_mode = False
            for cid, params in [
                ("os.status", {}),
                ("audio.volume.set", {"level": 50}),
                ("audio.volume.step", {"delta": 10}),
            ]:
                res = pack.dispatch_os_control(cid, params, desktop_url=base)
                self.assertFalse(res["ok"])
                self.assertFalse(res["read_back_match"])

            _StubHandler.html_200_mode = False
            _StubHandler.array_json_mode = True
            for cid, params in [
                ("os.status", {}),
                ("audio.volume.set", {"level": 50}),
            ]:
                res = pack.dispatch_os_control(cid, params, desktop_url=base)
                self.assertFalse(res["ok"])
                self.assertFalse(res["read_back_match"])
        finally:
            _StubHandler.html_200_mode = False
            _StubHandler.array_json_mode = False
            server.shutdown()
            server.server_close()

    def test_urbot_provider_block_and_non_chat_fallthrough(self) -> None:
        urbot_path = Path(__file__).resolve().parents[2] / "urbot" / "bot.py"
        discord_mod = types.ModuleType("discord")

        class _FakeClient:
            def __init__(self, *args, **kwargs):
                pass

        class _FakeIntents:
            message_content = False

            @classmethod
            def default(cls):
                return cls()

        class _FakeTree:
            def __init__(self, _client):
                pass

            def add_command(self, _cmd):
                pass

        class _FakeGroup:
            def __init__(self, *args, **kwargs):
                pass

            def command(self, *args, **kwargs):
                return lambda fn: fn

        class _FakeChoice:
            def __init__(self, *args, **kwargs):
                self.name = kwargs.get("name", "")
                self.value = kwargs.get("value", "")

            @classmethod
            def __class_getitem__(cls, _item):
                return cls

        app_cmds = types.ModuleType("discord.app_commands")
        app_cmds.CommandTree = _FakeTree
        app_cmds.Group = _FakeGroup
        app_cmds.Choice = _FakeChoice
        app_cmds.choices = lambda **kwargs: (lambda fn: fn)

        discord_mod.Client = _FakeClient
        discord_mod.Intents = _FakeIntents
        discord_mod.Message = object
        discord_mod.Interaction = object
        discord_mod.Object = lambda id=0: id
        discord_mod.app_commands = app_cmds

        prev_discord = sys.modules.get("discord")
        prev_app = sys.modules.get("discord.app_commands")
        sys.modules["discord"] = discord_mod
        sys.modules["discord.app_commands"] = app_cmds
        try:
            spec = importlib.util.spec_from_file_location("urbot_bot_under_test", urbot_path)
            assert spec and spec.loader
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)

            self.assertTrue(mod._is_blocked_provider("claudev2"))
            self.assertTrue(mod._is_blocked_provider("claude3.5-sonnet"))
            self.assertTrue(mod._is_blocked_provider("claude-3-opus"))
            self.assertTrue(mod._is_blocked_provider("anthropic"))
            self.assertFalse(mod._is_blocked_provider("claudette"))
            self.assertTrue(bool(mod.NON_CHAT_MODEL_RE.search("dall-e-3")))
            self.assertTrue(bool(mod.NON_CHAT_MODEL_RE.search("image-gen-v1")))
            self.assertFalse(bool(mod.NON_CHAT_MODEL_RE.search("aitherbits-image-chat")))

            # Non-chat UPRIZE_MODEL falls through to /v1/models discovery
            import httpx

            async def _run_fallthrough():
                def handler(request: httpx.Request) -> httpx.Response:
                    return httpx.Response(200, json={"data": [{"id": "whisper-large-v3"}, {"id": "aithercore-14b-omni"}]})

                transport = httpx.MockTransport(handler)
                mod.OPENAI_BASE_URL = "http://127.0.0.1:10000"
                mod.UPRIZE_MODEL = "whisper-large-v3"
                mod._CACHED_DISCOVERED_MODEL = None
                async with httpx.AsyncClient(transport=transport) as client:
                    return await mod.resolve_urbot_model(client, {})

            selected = asyncio.run(_run_fallthrough())
            self.assertEqual(selected, "aithercore-14b-omni")

            async def _run_blocked_base_with_uprize_model():
                transport = httpx.MockTransport(lambda _r: httpx.Response(200, json={"data": [{"id": "aithercore-14b-omni"}]}))
                mod.OPENAI_BASE_URL = "https://api.anthropic.com/v1"
                mod.UPRIZE_MODEL = "aithercore-14b-omni"
                mod._CACHED_DISCOVERED_MODEL = None
                async with httpx.AsyncClient(transport=transport) as client:
                    return await mod.resolve_urbot_model(client, {})

            self.assertIsNone(asyncio.run(_run_blocked_base_with_uprize_model()))
        finally:
            if prev_discord is None:
                sys.modules.pop("discord", None)
            else:
                sys.modules["discord"] = prev_discord
            if prev_app is None:
                sys.modules.pop("discord.app_commands", None)
            else:
                sys.modules["discord.app_commands"] = prev_app


if __name__ == "__main__":
    unittest.main()
