"""Run the Cloudflare Python Worker locally against SQLite.

The worker imports Cloudflare/Pyodide-only modules (js, pyodide.ffi, workers).
This harness supplies small stand-ins so the FastAPI app can be tested with
an in-memory D1 replacement built from the real migrations."""
import hashlib
import json
import pathlib
import sqlite3
import sys
import types

ROOT = pathlib.Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT.parent / "migrations"


# ---- js / pyodide stand-ins -------------------------------------------------
class _Bytes:
    def __init__(self, data):
        self._data = bytes(data)

    def to_py(self):
        return self

    def tobytes(self):
        return self._data


class _Uint8Array:
    @staticmethod
    def new(data):
        return _Bytes(data)


class _Subtle:
    async def importKey(self, fmt, key, algo, extractable, usages):
        return bytes(key)

    async def deriveBits(self, algorithm, key, length):
        return hashlib.pbkdf2_hmac("sha256", key, bytes(algorithm["salt"]), algorithm["iterations"], length // 8)


js = types.ModuleType("js")
js.Object = types.SimpleNamespace(fromEntries=dict)
js.Uint8Array = _Uint8Array
js.JSON = types.SimpleNamespace(parse=json.loads, stringify=json.dumps)
js.crypto = types.SimpleNamespace(subtle=_Subtle(), getRandomValues=None)
sys.modules["js"] = js

pyodide = types.ModuleType("pyodide")
ffi = types.ModuleType("pyodide.ffi")
ffi.to_js = lambda value, **kwargs: value
pyodide.ffi = ffi
sys.modules["pyodide"] = pyodide
sys.modules["pyodide.ffi"] = ffi

FETCH_HANDLER = {"fn": None}


async def _fetch(url, **kwargs):
    if FETCH_HANDLER["fn"] is None:
        raise RuntimeError("network disabled in tests")
    return await FETCH_HANDLER["fn"](url, **kwargs)


workers = types.ModuleType("workers")
workers.asgi = types.SimpleNamespace(entrypoint=lambda app: type("Entry", (), {"app": app}))
workers.fetch = _fetch
sys.modules["workers"] = workers


# ---- D1 stand-in -----------------------------------------------------------
class _Result:
    def __init__(self, rows):
        self.results = rows


class Statement:
    def __init__(self, db, sql, args=()):
        self.db, self.sql, self.args = db, sql, tuple(args)

    def bind(self, *args):
        return Statement(self.db, self.sql, args)

    def _exec(self):
        return self.db.conn.execute(self.sql, self.args)

    async def first(self):
        cur = self._exec()
        row = cur.fetchone()
        if not self.db.in_batch:
            self.db.conn.commit()
        return dict(row) if row else None

    async def all(self):
        cur = self._exec()
        rows = [dict(r) for r in cur.fetchall()]
        if not self.db.in_batch:
            self.db.conn.commit()
        return _Result(rows)

    async def run(self):
        cur = self._exec()
        if not self.db.in_batch:
            self.db.conn.commit()
        return {"meta": {"last_row_id": cur.lastrowid, "changes": cur.rowcount}}


class FakeD1:
    def __init__(self):
        self.conn = sqlite3.connect(":memory:", check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA foreign_keys=ON")
        self.in_batch = False
        for path in sorted(MIGRATIONS.glob("*.sql")):
            self.conn.executescript(path.read_text())

    def prepare(self, sql):
        return Statement(self, sql)

    async def batch(self, statements):
        self.in_batch = True
        try:
            self.conn.execute("SAVEPOINT batch")
            out = []
            for st in statements:
                cur = st._exec()
                rows = [dict(x) for x in cur.fetchall()] if cur.description else []
                out.append({"results": rows, "meta": {"last_row_id": cur.lastrowid, "changes": cur.rowcount}})
            self.conn.execute("RELEASE batch")
            self.conn.commit()
            return out
        except Exception:
            self.conn.execute("ROLLBACK TO batch")
            self.conn.execute("RELEASE batch")
            raise
        finally:
            self.in_batch = False


class _Assets:
    async def fetch(self, url):
        class R:
            status = 200
            headers = {"content-type": "text/html"}

            async def bytes(self):
                return b"<html></html>"
        return R()


def make_client():
    sys.path.insert(0, str(ROOT / "src"))
    import importlib
    import worker
    importlib.reload(worker)
    from fastapi.testclient import TestClient
    db = FakeD1()
    env = types.SimpleNamespace(DB=db, ASSETS=_Assets(), AI_ENCRYPTION_KEY="test-key-" + "x" * 40)

    async def wrapped(scope, receive, send):
        scope = dict(scope)
        scope["env"] = env
        await worker.app(scope, receive, send)

    client = TestClient(wrapped, base_url="https://testserver")
    return client, db, worker
