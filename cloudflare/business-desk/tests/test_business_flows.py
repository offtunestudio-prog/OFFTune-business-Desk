"""Regression tests for the hosted Business Desk worker.

Run from cloudflare/business-desk:  python -m pytest tests -q
"""
import datetime as dt
from unittest import mock

import pytest

from conftest_harness import make_client

PASSWORD = "correct-horse-battery"


def sign_in(client, email, password=PASSWORD):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"x-csrf-token": r.json()["csrf"]}


@pytest.fixture()
def workspace():
    client, db, worker = make_client()
    r = client.post("/api/auth/setup", json={"name": "Rik", "email": "owner@offtune.test", "password": PASSWORD})
    assert r.status_code == 200, r.text
    owner = {"x-csrf-token": r.json()["csrf"]}
    r = client.post("/api/products", headers=owner, json={"name": "Mix & Master", "sku": "MM-1", "product_type": "course",
                                                          "price": 30000, "commission_rate": 5, "installment_allowed": True})
    assert r.status_code in (200, 201), r.text
    product_id = db.conn.execute("SELECT id FROM products WHERE sku='MM-1'").fetchone()["id"]
    r = client.post("/api/team", headers=owner, json={"name": "Asha", "email": "asha@offtune.test", "password": PASSWORD, "role": "employee"})
    assert r.status_code in (200, 201), r.text
    return client, db, worker, owner, product_id


def sale_payload(product_id, **extra):
    body = {"customer": {"name": "Student One", "phone": "9000000000", "email": "s1@example.com"},
            "items": [{"product_id": product_id, "quantity": 1}], "booking_amount": 5000,
            "booking_collected": True, "installment_count": 0}
    body.update(extra)
    return body


def test_sale_by_employee_creates_incentive_for_collected_booking(workspace):
    client, db, worker, owner, product_id = workspace
    client.cookies.clear()
    emp = sign_in(client, "asha@offtune.test")
    r = client.post("/api/orders", headers=emp, json=sale_payload(product_id))
    assert r.status_code == 201, r.text
    events = db.conn.execute("SELECT amount_minor,beneficiary_role FROM commission_events").fetchall()
    # 5% of the 5,000 booking collected = 250.00
    assert [(e["amount_minor"], e["beneficiary_role"]) for e in events] == [(25000, "seller")]


def test_later_receipt_and_refund_adjust_incentives(workspace):
    client, db, worker, owner, product_id = workspace
    client.cookies.clear()
    emp = sign_in(client, "asha@offtune.test")
    order_id = client.post("/api/orders", headers=emp, json=sale_payload(product_id)).json()["id"]
    r = client.post("/api/payments", headers=emp, json={"order_id": order_id, "amount": 10000, "payment_type": "receipt"})
    assert r.status_code == 201, r.text
    total = db.conn.execute("SELECT SUM(amount_minor) n FROM commission_events").fetchone()["n"]
    assert total == 25000 + 50000
    client.cookies.clear()
    owner = sign_in(client, "owner@offtune.test")
    r = client.post("/api/payments", headers=owner, json={"order_id": order_id, "amount": 10000, "payment_type": "refund"})
    assert r.status_code == 201, r.text
    total = db.conn.execute("SELECT SUM(amount_minor) n FROM commission_events").fetchone()["n"]
    assert total == 25000


def test_owner_sales_do_not_create_incentives(workspace):
    client, db, worker, owner, product_id = workspace
    r = client.post("/api/orders", headers=owner, json=sale_payload(product_id))
    assert r.status_code == 201, r.text
    assert db.conn.execute("SELECT COUNT(*) n FROM commission_events").fetchone()["n"] == 0


def test_sale_dated_today_in_india_is_accepted_before_0530(workspace):
    client, db, worker, owner, product_id = workspace
    # 03:45 IST on 24 Dec is still 23 Dec in UTC.
    fixed = dt.datetime(2026, 12, 23, 22, 15, tzinfo=dt.timezone.utc)

    class FakeDatetime(dt.datetime):
        @classmethod
        def now(cls, tz=None):
            return fixed.astimezone(tz) if tz else fixed.replace(tzinfo=None)

    with mock.patch.object(worker, "datetime", FakeDatetime):
        r = client.post("/api/orders", headers=owner, json=sale_payload(product_id, order_date="2026-12-24"))
    assert r.status_code == 201, r.text


def test_invoice_number_collision_is_retried(workspace):
    client, db, worker, owner, product_id = workspace
    first = client.post("/api/orders", headers=owner, json=sale_payload(product_id)).json()
    # Simulate a stale counter, as when two sales are saved at the same moment.
    db.conn.execute("UPDATE settings SET value=? WHERE key='next_invoice_number'",
                    (first["invoice_no"].rsplit("-", 1)[1].lstrip("0"),))
    db.conn.commit()
    second = client.post("/api/orders", headers=owner, json=sale_payload(product_id))
    assert second.status_code == 201, second.text
    assert second.json()["invoice_no"] != first["invoice_no"]


def test_login_is_locked_after_repeated_failures(workspace):
    client, db, worker, owner, product_id = workspace
    client.cookies.clear()
    for _ in range(5):
        assert client.post("/api/auth/login", json={"email": "asha@offtune.test", "password": "wrong-password-1"}).status_code == 401
    r = client.post("/api/auth/login", json={"email": "asha@offtune.test", "password": PASSWORD})
    assert r.status_code == 429


def test_security_headers_present(workspace):
    client, *_ = workspace
    r = client.get("/api/auth/session")
    assert r.headers["x-frame-options"] == "DENY"
    assert "frame-ancestors 'none'" in r.headers["content-security-policy"]
    assert r.headers["cache-control"] == "no-store"


def test_owner_can_assign_sale_to_employee(workspace):
    client, db, worker, owner, product_id = workspace
    emp_id = db.conn.execute("SELECT id FROM users WHERE email='asha@offtune.test'").fetchone()["id"]
    r = client.post("/api/orders", headers=owner, json=sale_payload(product_id, employee_id=emp_id))
    assert r.status_code == 201, r.text
    assert db.conn.execute("SELECT employee_id FROM orders").fetchone()["employee_id"] == emp_id
    assert db.conn.execute("SELECT COUNT(*) n FROM commission_events WHERE employee_id=?", (emp_id,)).fetchone()["n"] == 1
