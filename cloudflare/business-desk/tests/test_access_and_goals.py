"""Who may see what, managers' own students, and detailed month targets."""
import json

import pytest

from test_business_flows import PASSWORD, sale_payload, sign_in, workspace as plain_workspace  # noqa: F401


@pytest.fixture()
def workspace(plain_workspace):  # noqa: F811
    client, db, worker, owner, product_id = plain_workspace
    r = client.post("/api/team", headers=owner, json={"name": "Chayan Saha", "email": "lead@offtune.test", "password": PASSWORD, "role": "manager"})
    assert r.status_code == 201, r.text
    boss = db.conn.execute("SELECT id FROM users WHERE role='manager'").fetchone()["id"]
    db.conn.execute("UPDATE users SET manager_id=? WHERE role='employee'", (boss,))
    return client, db, worker, owner, product_id


def people(db):
    rows = {r["email"]: r["id"] for r in db.conn.execute("SELECT id,email FROM users")}
    return rows


def switch(client, email):
    client.cookies.clear()
    return sign_in(client, email)


def manager_mail(db):
    return db.conn.execute("SELECT email FROM users WHERE role='manager'").fetchone()["email"]


def test_manager_sees_each_balance_but_no_company_totals(workspace):
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    assert client.post("/api/orders", headers=owner, json=sale_payload(product_id, employee_id=emp)).status_code == 201
    assert client.post("/api/orders", headers=owner, json=sale_payload(product_id)).status_code == 201
    switch(client, manager_mail(db))
    orders = client.get("/api/orders").json()
    assert len(orders) == 1 and orders[0]["pending"] > 0
    assert not {"total", "received", "discount"} & set(orders[0])
    assert not {"order_value", "received", "unit_price"} & set(orders[0]["products"][0])
    overview = client.get("/api/dashboard/overview").json()
    assert "outstanding" not in overview and "sales" not in overview and "received" not in overview and "company" not in overview["scopes"]
    assert "outstanding" not in json.dumps(overview["scopes"])
    for path in ("/api/analytics/courses", "/api/analytics/batches"):
        for row in client.get(path).json():
            assert not {"expected", "received", "pending"} & set(row)
            assert row["orders"] <= 1
    assert client.get("/api/settings").status_code == 403 and client.get("/api/backup").status_code == 403


def test_employee_course_list_is_only_their_students(workspace):
    client, db, worker, owner, product_id = workspace
    client.post("/api/orders", headers=owner, json=sale_payload(product_id))
    switch(client, "asha@offtune.test")
    assert all(row["orders"] == 0 for row in client.get("/api/analytics/courses").json())


def test_role_ticks_are_enforced_by_the_server(workspace):
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    client.post("/api/orders", headers=owner, json=sale_payload(product_id, employee_id=emp))
    r = client.post("/api/team/designations", headers=owner, json={"name": "Caller", "role_class": "employee", "permissions": ["overview", "followup"], "data_permissions": ["outstanding-balances"]})
    assert r.status_code in (200, 201), r.text
    role = db.conn.execute("SELECT id FROM designations WHERE name='Caller'").fetchone()["id"]
    db.conn.execute("UPDATE users SET designation_id=? WHERE id=?", (role, emp))
    switch(client, "asha@offtune.test")
    assert client.get("/api/invoices").status_code == 403
    assert client.get("/api/commissions").status_code == 403
    due = client.get("/api/installments").json()[0]
    assert "balance" in due and not {"amount", "paid", "phone", "email"} & set(due)
    order = client.get("/api/orders").json()[0]
    assert "pending" in order and "total" not in order


def test_company_revenue_cannot_be_given_to_a_role(workspace):
    client, db, worker, owner, product_id = workspace
    client.post("/api/team/designations", headers=owner, json={"name": "Lead", "role_class": "manager", "permissions": ["overview"], "data_permissions": ["company-revenue", "own-incentives"]})
    saved = json.loads(db.conn.execute("SELECT data_permissions_json FROM designations WHERE name='Lead'").fetchone()["data_permissions_json"])
    assert saved == ["own-incentives"]


def test_manager_can_work_on_their_own_student_and_batches(workspace):
    client, db, worker, owner, product_id = workspace
    headers = switch(client, manager_mail(db))
    r = client.post("/api/orders", headers=headers, json=sale_payload(product_id))
    assert r.status_code == 201, r.text
    assert client.get("/api/orders").json()[0]["can_manage"] is True
    assert all(row["can_manage"] for row in client.get("/api/installments").json())
    assert client.post("/api/batches", headers=headers, json={"name": "Manager batch", "product_id": product_id, "active": True}).status_code == 201
    assert client.post("/api/expenses", headers=headers, json={"description": "Tea", "amount": 100}).status_code == 201
    switch(client, "asha@offtune.test")
    assert client.get("/api/expenses").status_code == 403


def test_manager_sees_only_their_own_expense_entries(workspace):
    client, db, worker, owner, product_id = workspace
    client.post("/api/expenses", headers=owner, json={"description": "Company ads", "amount": 50000})
    headers = switch(client, manager_mail(db))
    client.post("/api/expenses", headers=headers, json={"description": "Tea", "amount": 100})
    assert [e["description"] for e in client.get("/api/expenses").json()] == ["Tea"]


def full(client, headers, **body):
    return client.post("/api/targets/full", headers=headers, json={"month": "2027-01", **body})


def test_full_target_by_course_spreads_over_working_days(workspace):
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    r = full(client, owner, user_id=emp, courses=[{"product_id": product_id, "target": 26}], calls=60, collect=100000, note="Start with old leads")
    assert r.status_code == 200, r.text
    t = client.get(f"/api/targets/person?user_id={emp}&month=2027-01").json()
    days = [d for w in t["weeks"] for d in w["days"]]
    assert t["monthly_target"] == 26 and sum(d["target"] for d in days) == 26
    assert all(d["target"] == 0 for d in days if __import__("datetime").date.fromisoformat(d["date"]).weekday() == 6)
    assert sum(w["base_target"] for w in t["weeks"]) == 26
    assert sum(w["base_target"] for w in t["course_targets"][0]["weeks"]) == 26
    assert t["calls_target"] == 60 and t["collect_target"] == 100000 and t["note"] == "Start with old leads"
    assert "Start with old leads" in db.conn.execute("SELECT body FROM team_messages ORDER BY id DESC").fetchone()["body"]


def test_full_target_by_day_makes_the_week_and_month(workspace):
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    r = full(client, owner, user_id=emp, days={"2027-01-04": 2, "2027-01-05": 3, "2027-01-20": 1})
    assert r.status_code == 200, r.text
    t = client.get(f"/api/targets/person?user_id={emp}&month=2027-01").json()
    assert t["monthly_target"] == 6
    assert {w["week_start"]: w["base_target"] for w in t["weeks"] if w["base_target"]} == {"2027-01-04": 5, "2027-01-18": 1}


def test_manager_plans_days_inside_the_owners_goal(workspace):
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    boss = db.conn.execute("SELECT id FROM users WHERE role='manager'").fetchone()["id"]
    full(client, owner, user_id=emp, total=10, collect=5000)
    headers = switch(client, manager_mail(db))
    r = full(client, headers, user_id=emp, total=2, days={"2027-01-04": 10})
    assert r.status_code == 200 and r.json()["people"][0]["month_locked"] is True
    t = client.get(f"/api/targets/person?user_id={emp}&month=2027-01").json()
    assert t["monthly_target"] == 10 and "collect_target" not in t and "collected" not in t
    assert db.conn.execute("SELECT collect_minor FROM target_details WHERE user_id=?", (emp,)).fetchone()["collect_minor"] == 500000
    assert full(client, headers, user_id=boss, total=1).status_code == 403
    assert full(client, headers, user_id=emp, total=3, collect=100).status_code == 400


def test_day_tick_is_personal_and_never_counts_as_a_sale(workspace):
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    today = worker._today().isoformat()
    headers = switch(client, "asha@offtune.test")
    assert client.post("/api/targets/day-check", headers=headers, json={"day": today, "note": "Done"}).status_code == 200
    assert client.post("/api/targets/day-check", headers=headers, json={"day": "2099-01-01"}).status_code == 400
    t = client.get("/api/targets/person").json()
    day = next(d for w in t["weeks"] for d in w["days"] if d["date"] == today)
    assert day["checked"] is True and day["completed"] == 0 and t["monthly_completed"] == 0
    assert client.get(f"/api/targets/person?user_id={emp + 50}").status_code == 404
    boss = db.conn.execute("SELECT id FROM users WHERE role='manager'").fetchone()["id"]
    assert client.get(f"/api/targets/person?user_id={boss}").status_code == 404
    assert client.post("/api/targets/day-check", headers=headers, json={"day": today, "done": False}).json()["checked"] is False


def test_person_page_and_save_stay_under_the_free_query_limit(workspace):
    import conftest_harness as h
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    count, original = [0], h.Statement._exec

    def counted(self):
        count[0] += 1
        return original(self)
    h.Statement._exec = counted
    try:
        assert full(client, owner, user_id=emp, courses=[{"product_id": product_id, "target": 30}]).status_code == 200
        assert count[0] <= 50, count[0]
        count[0] = 0
        client.get(f"/api/targets/person?user_id={emp}&month=2027-01")
        assert count[0] <= 50, count[0]
    finally:
        h.Statement._exec = original


def test_own_goal_and_tentative_income(workspace):
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    row = db.conn.execute("SELECT price_minor,commission_rate FROM products WHERE id=?", (product_id,)).fetchone()
    full(client, owner, user_id=emp, courses=[{"product_id": product_id, "target": 10}])
    price = row["price_minor"] / 100
    headers = switch(client, "asha@offtune.test")
    assert client.post("/api/targets/self-goal", headers=headers, json={"month": "2027-01", "courses": [{"product_id": product_id, "target": 15}]}).json()["total"] == 15
    assert client.post("/api/targets/self-goal", headers=headers, json={"month": "2020-01", "courses": []}).status_code == 400
    t = client.get("/api/targets/person?month=2027-01").json()
    course = t["income"]["courses"][0]
    assert course["per_sale"] == round(price * 0.025) and course["own_goal"] == 15 and t["own_goal"] == 15
    assert t["income"]["target"] == price * 0.025 * 10 and t["income"]["now"] == 0
    assert "estimated_income" not in t and t["monthly_target"] == 10
    switch(client, manager_mail(db))
    lead = client.get("/api/targets/person?month=2027-01").json()
    assert lead["income"]["team_target"] == price * 0.025 * 10
    assert client.get(f"/api/targets/person?user_id={emp}&month=2027-01").json()["own_goal"] == 15


def test_estimate_matches_the_real_incentive(workspace):
    client, db, worker, owner, product_id = workspace
    emp = db.conn.execute("SELECT id FROM users WHERE role='employee'").fetchone()["id"]
    order = client.post("/api/orders", headers=owner, json={"customer": {"name": "Full Payer"}, "items": [{"product_id": product_id, "quantity": 1}], "employee_id": emp}).json()
    total = db.conn.execute("SELECT total_minor FROM orders WHERE id=?", (order["id"],)).fetchone()["total_minor"] / 100
    assert client.post("/api/payments", headers=owner, json={"order_id": order["id"], "amount": total, "payment_type": "receipt"}).status_code in (200, 201)
    real = {r["employee_id"]: r["n"] / 100 for r in db.conn.execute("SELECT employee_id,SUM(amount_minor) n FROM commission_events GROUP BY employee_id")}
    switch(client, "asha@offtune.test")
    assert client.get("/api/targets/person").json()["income"]["now"] == real[emp]
    switch(client, manager_mail(db))
    boss = db.conn.execute("SELECT id FROM users WHERE role='manager'").fetchone()["id"]
    assert client.get("/api/targets/person").json()["income"]["team_now"] == real[boss]
