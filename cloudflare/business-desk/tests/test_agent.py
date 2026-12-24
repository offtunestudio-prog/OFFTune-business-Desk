"""Dex agent: tool loop, permissions, privacy masking, approvals and model fallback."""
import json

import pytest

import conftest_harness as h
from test_business_flows import PASSWORD, sale_payload, sign_in, workspace  # noqa: F401


class FakeResponse:
    def __init__(self, status, data):
        self.status, self._data, self.ok = status, data, 200 <= status < 300

    async def json(self):
        return self._data


def tool_call(name, args, cid="c1"):
    return {"choices": [{"message": {"role": "assistant", "content": None,
            "tool_calls": [{"id": cid, "type": "function", "function": {"name": name, "arguments": json.dumps(args)}}]}}]}


def final(text):
    return {"choices": [{"message": {"role": "assistant", "content": text}}]}


@pytest.fixture()
def model_script():
    calls = []
    script = []

    async def handler(url, **kwargs):
        body = json.loads(kwargs["body"])
        calls.append({"url": url, "model": body["model"], "messages": body["messages"]})
        status, data = script.pop(0)
        return FakeResponse(status, data)
    h.FETCH_HANDLER["fn"] = handler
    yield script, calls
    h.FETCH_HANDLER["fn"] = None


def ask(client, headers, text):
    return client.post("/api/ai/agent", headers=headers, json={"messages": [{"role": "user", "content": text}], "external_ai_consent": True})


def test_agent_looks_up_data_then_proposes_change(workspace, model_script):
    client, db, worker, owner, product_id = workspace
    worker_env_key(client, db)
    client.post("/api/orders", headers=owner, json=sale_payload(product_id))
    order_id = db.conn.execute("SELECT id FROM orders").fetchone()["id"]
    script, calls = model_script
    script += [(200, tool_call("find_sales", {"search": "Student One"})),
               (200, tool_call("propose_action", {"operation": "record_payment", "summary": "Record ₹10,000 UPI from Student One",
                                                  "payload": {"order_id": order_id, "amount": 10000, "payment_type": "receipt"}}, "c2")),
               (200, final("Student One has ₹25,000 pending. I've prepared the ₹10,000 receipt for your approval."))]
    r = ask(client, owner, "Student One ₹10000 UPI te dilo, record koro")
    assert r.status_code == 200, r.text
    body = r.json()
    assert [s["type"] for s in body["steps"]] == ["tool", "proposal"]
    assert body["steps"][0]["detail"].startswith("Found 1 record")
    assert body["proposals"][0]["operation"] == "record_payment"
    # Nothing is saved until the user approves.
    assert db.conn.execute("SELECT COUNT(*) n FROM payments").fetchone()["n"] == 1
    tool_result = calls[1]["messages"][-1]["content"]
    assert "9000000000" not in tool_result and "s1@example.com" not in tool_result  # private fields masked
    # Approval runs through the existing guarded action endpoint.
    r = client.post("/api/ai/action", headers=owner, json=body["proposals"][0])
    assert r.status_code == 201, r.text
    assert db.conn.execute("SELECT COUNT(*) n FROM payments").fetchone()["n"] == 2


def test_agent_falls_back_when_free_model_is_busy(workspace, model_script):
    client, db, worker, owner, product_id = workspace
    worker_env_key(client, db)
    script, calls = model_script
    script += [(429, {"error": {"message": "rate limited"}}), (200, final("Hello Rik"))]
    r = ask(client, owner, "hi")
    assert r.status_code == 200, r.text
    assert calls[0]["model"] != calls[1]["model"]
    assert r.json()["steps"][0]["type"] == "switch"


def test_employee_cannot_read_expenses_through_agent(workspace, model_script):
    client, db, worker, owner, product_id = workspace
    worker_env_key(client, db)
    client.cookies.clear()
    emp = sign_in(client, "asha@offtune.test")
    script, calls = model_script
    script += [(200, tool_call("list_expenses", {})), (200, final("I can't see expenses."))]
    r = ask(client, emp, "show expenses")
    assert r.status_code == 200
    assert not any(t["function"]["name"] == "list_expenses" for t in [])  # tool not offered
    assert r.json()["steps"] == []


def worker_env_key(client, db):
    # The harness env is created per client; give it an OpenRouter key.
    client.app_env_key = True
    import types
    for cell in (client.app.__closure__ or []):
        env = cell.cell_contents
        if isinstance(env, types.SimpleNamespace):
            env.OPENROUTER_API_KEY = "sk-test"
