"""Week and day goals, saved preferences, step-by-step Dex, invoice design and query limits."""
import conftest_harness as h
from test_agent import final, model_script, tool_call, worker_env_key  # noqa: F401
from test_business_flows import sale_payload, sign_in, workspace  # noqa: F401


def person(client, user_id, month="2027-01"):
    return next(p for p in client.get(f"/api/targets?month={month}").json()["team"] if p["id"] == user_id)


def week(p, start):
    return next(w for w in p["weeks"] if w["week_start"] == start)


def employee_id(db):
    return db.conn.execute("SELECT id FROM users WHERE role='employee' ORDER BY id").fetchone()["id"]


def set_month(client, headers, user_id, count, month="2027-01"):
    r = client.post("/api/targets", headers=headers, json={"user_id": user_id, "period_type": "monthly", "period": month, "conversion_target": count})
    assert r.status_code == 200, r.text


def test_week_goal_moves_the_month_goal(workspace):
    client, db, worker, owner, _ = workspace
    emp = employee_id(db)
    set_month(client, owner, emp, 12)
    before = week(person(client, emp), "2027-01-11")["base_target"]
    r = client.post("/api/targets/plan", headers=owner, json={"user_id": emp, "month": "2027-01", "weeks": [{"week_start": "2027-01-11", "target": before + 3}]})
    assert r.status_code == 200, r.text
    after = person(client, emp)
    assert week(after, "2027-01-11")["base_target"] == before + 3
    assert after["monthly_target"] == 15
    assert sum(w["base_target"] for w in after["weeks"]) == 15


def test_day_goals_add_up_to_the_week(workspace):
    client, db, worker, owner, _ = workspace
    emp = employee_id(db)
    days = {"2027-01-11": 2, "2027-01-12": 0, "2027-01-13": 4}
    r = client.post("/api/targets/plan", headers=owner, json={"user_id": emp, "month": "2027-01", "weeks": [{"week_start": "2027-01-11", "days": days}]})
    assert r.status_code == 200, r.text
    w = week(person(client, emp), "2027-01-11")
    assert w["base_target"] == 6 and w["custom_days"]
    assert {d["date"]: d["target"] for d in w["days"] if d["target"]} == {"2027-01-11": 2, "2027-01-13": 4}


def test_employee_cannot_change_goals(workspace):
    client, db, worker, owner, _ = workspace
    emp = employee_id(db)
    client.cookies.clear()
    headers = sign_in(client, "asha@offtune.test")
    r = client.post("/api/targets/plan", headers=headers, json={"user_id": emp, "month": "2027-01", "weeks": [{"week_start": "2027-01-11", "target": 1}]})
    assert r.status_code == 403


def test_bad_goal_values_are_refused(workspace):
    client, db, worker, owner, _ = workspace
    emp = employee_id(db)
    for bad in ({"week_start": "2027-01-12", "target": 3}, {"week_start": "2027-01-11", "target": -1}, {"week_start": "x", "target": 1}):
        r = client.post("/api/targets/plan", headers=owner, json={"user_id": emp, "month": "2027-01", "weeks": [bad]})
        assert 400 <= r.status_code < 500, (bad, r.status_code)


def test_preferences_are_private_and_size_limited(workspace):
    client, db, worker, owner, _ = workspace
    assert client.post("/api/preferences", headers=owner, json={"accent": "#2f6bff"}).status_code == 200
    assert client.get("/api/preferences").json()["accent"] == "#2f6bff"
    assert client.post("/api/preferences", headers=owner, json={"x": "a" * 9000}).status_code == 400
    client.cookies.clear()
    assert client.get("/api/preferences").status_code == 401
    sign_in(client, "asha@offtune.test")
    assert "accent" not in client.get("/api/preferences").json()


def test_app_works_before_the_new_migrations_are_applied(workspace):
    client, db, worker, owner, product_id = workspace
    for table in ("target_day_allocations", "user_preferences", "login_attempts"):
        db.conn.execute(f"DROP TABLE IF EXISTS {table}")
    assert client.get("/api/targets?month=2027-01").status_code == 200
    assert client.get("/api/preferences").status_code == 200
    assert client.post("/api/preferences", headers=owner, json={"theme": "dark"}).status_code == 200
    emp = employee_id(db)
    r = client.post("/api/targets/plan", headers=owner, json={"user_id": emp, "month": "2027-01", "weeks": [{"week_start": "2027-01-11", "days": {"2027-01-11": 1}}]})
    assert r.status_code == 200, r.text
    client.cookies.clear()
    sign_in(client, "asha@offtune.test")


def agent(client, headers, text, **extra):
    return client.post("/api/ai/agent", headers=headers, json={"messages": [{"role": "user", "content": text}], "external_ai_consent": True, **extra})


def test_dex_works_one_step_at_a_time(workspace, model_script):
    client, db, worker, owner, product_id = workspace
    worker_env_key(client, db)
    script, _ = model_script
    script += [(200, tool_call("control_app", {"action": "open_section", "section": "invoices"})), (200, final("Opened."))]
    first = agent(client, owner, "invoices dekhao", single_step=True).json()
    assert first["done"] is False
    assert first["steps"][0]["type"] == "ui" and first["steps"][0]["ui"]["section"] == "invoices"
    second = agent(client, owner, "invoices dekhao", single_step=True, turn=first["turn"]).json()
    assert second["done"] is True and second["answer"] == "Opened."


def test_dex_reads_nothing_when_records_are_switched_off(workspace, model_script):
    client, db, worker, owner, product_id = workspace
    client.post("/api/orders", headers=owner, json=sale_payload(product_id))
    worker_env_key(client, db)
    script, calls = model_script
    script += [(200, tool_call("find_sales", {"search": "Student"})), (200, final("Records are off."))]
    r = agent(client, owner, "show sales", share_workspace=False)
    assert r.status_code == 200
    assert r.json()["steps"] == [] or all(s.get("ok") is False for s in r.json()["steps"])
    assert "Student One" not in str([c["messages"] for c in calls])


def test_invoice_uses_saved_design_and_shows_no_blank_amounts(workspace):
    client, db, worker, owner, product_id = workspace
    client.post("/api/orders", headers=owner, json=sale_payload(product_id))
    db.conn.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('invoice_accent_color','#123abc')")
    invoice_id = db.conn.execute("SELECT id FROM invoices").fetchone()["id"]
    html = str(client.get(f"/api/invoices/{invoice_id}/preview").text)
    assert "#123abc" in html
    assert ">₹</" not in html and "None" not in html


def test_big_lists_stay_under_the_free_query_limit(workspace):
    client, db, worker, owner, product_id = workspace
    for i in range(25):
        assert client.post("/api/orders", headers=owner, json=sale_payload(product_id)).status_code == 201
    count, original = [0], h.Statement._exec

    def counted(self):
        count[0] += 1
        return original(self)
    h.Statement._exec = counted
    try:
        for path in ("/api/targets?month=2026-12", "/api/payments", "/api/installments", "/api/orders", "/api/team", "/api/commissions",
                     "/api/analytics/courses", "/api/analytics/batches", "/api/dashboard", "/api/invoices", "/api/customers/1"):
            count[0] = 0
            assert client.get(path).status_code == 200, path
            assert count[0] <= 50, (path, count[0])
    finally:
        h.Statement._exec = original
