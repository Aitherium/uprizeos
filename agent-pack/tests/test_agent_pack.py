from __future__ import annotations

import http.server
import json
import threading
import unittest

import uprize_agent_pack as pack


class _StubHandler(http.server.BaseHTTPRequestHandler):
    state = {"audio_volume": 65, "display_brightness": 80}
    last_generate_payload = None

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def do_GET(self) -> None:
        if self.path == "/os/state":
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
            cid = data.get("control_id")
            params = data.get("params") or {}
            if cid == "audio.volume.set":
                # Simulate intentional mismatch when level == 99 for test coverage
                self.state["audio_volume"] = 11 if params.get("level") == 99 else params.get("level")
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
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
