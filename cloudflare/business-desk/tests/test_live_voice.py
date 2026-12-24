"""Live voice: the key stays on the server, tools follow the person's own access, free models only."""
import json
import types

import pytest

import conftest_harness as h
from test_access_and_goals import manager_mail, switch, workspace  # noqa: F401
from test_agent import FakeResponse
from test_business_flows import workspace as plain_workspace  # noqa: F401


@pytest.fixture()
def google(workspace):  # noqa: F811
    client, *_ = workspace
    calls = []

    async def handler(url, **kwargs):
        calls.append({"url": url, "body": json.loads(kwargs.get("body") or "{}"), "headers": kwargs.get("headers") or {}})
        return FakeResponse(200, {"name": "auth_tokens/short"})
    h.FETCH_HANDLER["fn"] = handler
    yield calls
    h.FETCH_HANDLER["fn"] = None


def give_key(client):
    for cell in client.app.__closure__ or []:
        if isinstance(cell.cell_contents, types.SimpleNamespace):
            cell.cell_contents.GEMINI_API_KEY = "g-secret-key"


def start(client, headers, **body):
    return client.post("/api/ai/live-token", headers=headers, json={"external_ai_consent": True, **body})


def test_no_key_gives_a_clear_answer(workspace):  # noqa: F811
    client, db, worker, owner, _ = workspace
    r = start(client, owner)
    assert r.status_code == 503 and r.json()["code"] == "no_key"
    assert client.get("/api/ai/status").json()["live_enabled"] is False


def test_session_uses_the_free_live_model_and_hides_the_key(workspace, google):  # noqa: F811
    client, db, worker, owner, _ = workspace
    give_key(client)
    assert client.get("/api/ai/status").json()["live_enabled"] is True
    r = start(client, owner)
    assert r.status_code == 200, r.text
    assert "g-secret-key" not in r.text and google[0]["headers"]["x-goog-api-key"] == "g-secret-key"
    setup = r.json()["setup"]
    assert setup["model"] == "models/gemini-4-live"
    declared = {f["name"]: f for f in setup["tools"][0]["functionDeclarations"]}
    assert {"control_app", "find_dues", "propose_action", "answer_change"} <= set(declared)
    assert all(f["behavior"] == "BLOCKING" for f in declared.values())
    assert "payload_json" in declared["propose_action"]["parameters"]["properties"]
    # Gemini refuses an object that lists no fields, at any depth.
    def objects(schema):
        if schema.get("type") == "OBJECT":
            yield schema
        for child in [*schema.get("properties", {}).values(), *([schema["items"]] if "items" in schema else [])]:
            yield from objects(child)
    assert all(o.get("properties") for f in declared.values() if "parameters" in f for o in objects(f["parameters"]))
    assert {"fill_form", "submit_form", "read_screen", "press"} <= set(declared)
    # When one free model is used up, the next one takes over.
    order, used = [], []
    while (r := start(client, owner, skip_models=used)).status_code == 200:
        used.append(r.json()["model"])
        order.append(("behavior" in json.dumps(r.json()["setup"]["tools"]), "thinkingConfig" in r.json()["setup"]["generationConfig"]))
    assert used == ["gemini-4-live", "gemini-live-1", "gemini-3.8-live", "gemini-3.8-live-extended-thinking", "gemini-3.1-flash-live-preview"]
    assert order == [(True, False), (True, False), (True, False), (False, True), (False, False)]
    assert r.json()["code"] == "limit"


def test_consent_is_required(workspace, google):  # noqa: F811
    client, db, worker, owner, _ = workspace
    give_key(client)
    assert client.post("/api/ai/live-token", headers=owner, json={}).status_code == 400
    assert google == []


def tool(client, headers, name, args, **extra):
    return client.post("/api/ai/tool", headers=headers, json={"name": name, "args": args, **extra}).json()


def test_voice_tools_follow_access_and_never_write(workspace):  # noqa: F811
    client, db, worker, owner, product_id = workspace
    r = tool(client, owner, "propose_action", {"operation": "add_batch", "summary": "Add", "payload_json": json.dumps({"name": "B", "product_id": product_id})})
    assert r["proposal"]["payload"] == {"name": "B", "product_id": product_id}
    assert db.conn.execute("SELECT COUNT(*) n FROM batches WHERE name='B'").fetchone()["n"] == 0
    assert "error" in tool(client, owner, "list_products", {}, share_workspace=False)["result"]
    assert "error" in tool(client, owner, "propose_action", {"operation": "nope", "payload_json": "{"})["result"]
    client.post("/api/orders", headers=owner, json={"customer": {"name": "Z"}, "items": [{"product_id": product_id, "quantity": 1}]})
    lead = switch(client, manager_mail(db))
    seen = json.dumps(tool(client, lead, "course_analytics", {})) + json.dumps(tool(client, lead, "get_overview", {}))
    assert '"pending"' not in seen and '"outstanding"' not in seen and '"sales"' not in seen
    emp = switch(client, "asha@offtune.test")
    assert "error" in tool(client, emp, "list_expenses", {})["result"]


def test_only_the_owner_can_save_the_voice_key(workspace, google):  # noqa: F811
    client, db, worker, owner, _ = workspace
    emp = switch(client, "asha@offtune.test")
    assert client.post("/api/settings/voice-key", headers=emp, json={"key": "A" * 39}).status_code == 403
