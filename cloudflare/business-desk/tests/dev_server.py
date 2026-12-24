"""Local preview of the hosted worker + web UI on SQLite.

    python tests/dev_server.py            # http://127.0.0.1:8787
Seeds an owner (owner@offtune.test / correct-horse-battery), a manager, an employee and two courses."""
import mimetypes
import os
import pathlib
import sys
import types

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import conftest_harness as h  # noqa: E402

WEB = pathlib.Path(__file__).resolve().parents[3] / "web"


class DiskAssets:
    async def fetch(self, url):
        rel = url.split("assets.local/", 1)[1].split("?", 1)[0] or "index.html"
        path = (WEB / rel).resolve()
        if not str(path).startswith(str(WEB)) or not path.is_file():
            path = WEB / "index.html"
        data = path.read_bytes()
        ctype = mimetypes.guess_type(str(path))[0] or "application/octet-stream"

        class R:
            status = 200
            headers = {"content-type": ctype}

            async def bytes(self):
                return data
        return R()


def build():
    client, db, worker = h.make_client()
    env = types.SimpleNamespace(DB=db, ASSETS=DiskAssets(), AI_ENCRYPTION_KEY="dev-key-" + "x" * 40, OPENROUTER_API_KEY=os.environ.get("DEV_FAKE_AI") and "sk-dev" or "",
                                GEMINI_API_KEY=os.environ.get("DEV_FAKE_AI") and not os.environ.get("DEV_NO_VOICE_KEY") and "g-dev" or "")
    pw = "correct-horse-battery"
    r = client.post("/api/auth/setup", json={"name": "Rik Sahin", "email": "owner@offtune.test", "password": pw})
    csrf = {"x-csrf-token": r.json()["csrf"]}
    for sku, name, price in (("MM-PRO", "Complete Mix & Master — Live Pro", 45000), ("AI-MP", "Complete AI Music Production", 25000)):
        client.post("/api/products", headers=csrf, json={"name": name, "sku": sku, "product_type": "course", "price": price,
                                                          "commission_rate": 8, "installment_allowed": True})
    client.post("/api/team", headers=csrf, json={"name": "Chayan Saha", "email": "manager@offtune.test", "password": pw, "role": "manager"})
    mid = db.conn.execute("SELECT id FROM users WHERE role='manager'").fetchone()["id"]
    client.post("/api/team", headers=csrf, json={"name": "Asha Roy", "email": "asha@offtune.test", "password": pw, "role": "employee", "manager_id": mid})
    pid = db.conn.execute("SELECT id FROM products WHERE sku='MM-PRO'").fetchone()["id"]
    eid = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    import datetime as dt
    today = dt.date.fromisoformat(str(worker._today()))
    aid = db.conn.execute("SELECT id FROM products WHERE sku='AI-MP'").fetchone()["id"]
    client.post("/api/team", headers=csrf, json={"name": "Sourav Pal", "email": "sourav@offtune.test", "password": pw, "role": "employee", "manager_id": mid})
    sid = db.conn.execute("SELECT id FROM users WHERE email='sourav@offtune.test'").fetchone()["id"]
    for name, product in (("Jan 2027 Weekend", pid), ("Dec 2026 Evening", pid), ("AI Batch 1", aid)):
        client.post("/api/batches", headers=csrf, json={"name": name, "product_id": product, "active": True, "start_date": "2027-01-05"})
    batches = {r["product_id"]: r["id"] for r in db.conn.execute("SELECT id,product_id FROM batches")}
    names = ["Arjun Das", "Priya Sen", "Rohan Ghosh", "Meera Paul", "Sayan Dutta", "Ishita Bose", "Kabir Khan", "Tanvi Rao", "Dev Mitra", "Nisha Jain", "Farhan Ali", "Riya Kundu"]
    for i, name in enumerate(names):
        when = today - dt.timedelta(days=(i * 9) % 95)
        product = pid if i % 3 else aid
        first = (when.replace(day=1) + dt.timedelta(days=32)).replace(day=10)
        r = client.post("/api/orders", headers=csrf, json={"customer": {"name": name, "phone": f"98300000{i:02d}", "email": f"student{i}@example.com"},
            "items": [{"product_id": product, "quantity": 1, "batch_id": batches[product] if i % 4 else None}], "employee_id": [None, eid, sid, eid, mid][i % 5],
            "order_date": when.isoformat(), "booking_amount": 5000, "booking_collected": True, "booking_paid_on": when.isoformat(), "installment_count": 4, "first_due_date": first.isoformat()})
        assert r.status_code == 201, r.text
        if i % 3 == 1:
            client.post("/api/payments", headers=csrf, json={"order_id": r.json()["id"], "amount": 10000 if product == pid else 20000, "payment_type": "receipt", "method": "UPI", "paid_on": min(today, when + dt.timedelta(days=12)).isoformat()})
    for i, (cat, text, amount) in enumerate([("Ads & Marketing", "Instagram ads", 12000), ("Software & Tools", "Plugin licences", 6500), ("Salary", "Editor", 18000), ("Ads & Marketing", "Google ads", 4000)]):
        client.post("/api/expenses", headers=csrf, json={"spent_on": (today - dt.timedelta(days=i * 6)).isoformat(), "category": cat, "description": text, "amount": amount, "method": "UPI"})
    month = today.isoformat()[:7]
    client.post("/api/targets", headers=csrf, json={"user_id": eid, "period_type": "monthly", "period": month, "conversion_target": 12})
    client.post("/api/targets", headers=csrf, json={"user_id": mid, "period_type": "monthly", "period": month, "course_targets": [{"product_id": pid, "conversion_target": 6}, {"product_id": aid, "conversion_target": 4}]})
    client.post("/api/team/messages", headers=csrf, json={"recipient_id": eid, "title": "Call overdue students", "body": "Please finish the calls before 6 pm."})

    async def app(scope, receive, send):
        if scope["type"] == "http":
            scope = dict(scope)
            scope["env"] = env
            if os.environ.get("DEV_DELAY_MS") and scope["path"].startswith("/api/"):
                import asyncio
                await asyncio.sleep(int(os.environ["DEV_DELAY_MS"]) / 1000)
        await worker.app(scope, receive, send)
    return app


app = build()

if os.environ.get("DEV_FAKE_AI"):
    # Offline stand-in for the AI provider so the agent UI can be previewed without a key.
    import json as _json

    class _R:
        def __init__(self, data):
            self.status, self.ok, self._d = 200, True, data

        async def json(self):
            return self._d

    async def _fake(url, **kw):
        if "auth_tokens" in url:
            return _R({"name": "auth_tokens/dev"})
        if "/v1beta/models" in url:
            return _R({"models": []})
        msgs = _json.loads(kw["body"])["messages"]
        tool_msgs = [m for m in msgs if m.get("role") == "tool"]
        if not tool_msgs:
            return _R({"choices": [{"message": {"content": None, "tool_calls": [
                {"id": "a", "type": "function", "function": {"name": "get_overview", "arguments": "{}"}},
                {"id": "b", "type": "function", "function": {"name": "find_dues", "arguments": _json.dumps({"only_unpaid": True})}}]}}]})
        if len(tool_msgs) == 2:
            return _R({"choices": [{"message": {"content": None, "tool_calls": [
                {"id": "c", "type": "function", "function": {"name": "propose_action", "arguments": _json.dumps({
                    "operation": "send_team_message", "summary": "Remind Asha Roy to follow up the 5 students with dues this week",
                    "payload": {"recipient_id": 3, "title": "Follow up dues", "body": "Please call the 5 students with pending EMIs this week."}})}}]}}]})
        return _R({"choices": [{"message": {"content": "**Last 30 days**\n- Sales: ₹2,25,000 from 5 conversions\n- Collected: ₹25,000 (11%)\n- Outstanding: ₹2,00,000 across 5 students\n\nCollection is the weak spot. I've prepared a reminder for Asha to follow up — approve it below."}}]})
    h.FETCH_HANDLER["fn"] = _fake

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=int(sys.argv[1]) if len(sys.argv) > 1 else 8787, log_level="warning")
