from fastapi.testclient import TestClient
from api.index import app, sign_wallet

c = TestClient(app)
SHIP = {"full_name": "Aisha Khan", "email": "aisha@example.com", "phone": "+44 7700 900123",
        "address": "12 Garden Street", "city": "London", "country": "United Kingdom", "postal_code": "E1 6AN"}
CARD = {"name": "Aisha Khan", "number": "4242 4242 4242 4242", "expiry": "12/30", "cvc": "123"}


def new_wallet():
    r = c.post("/api/wallet"); assert r.status_code == 200
    return r.json()


def test_health():
    assert c.get("/api/health").json()["status"] == "ok"


def test_catalogue():
    r = c.get("/api/products").json()
    assert r["count"] == 19
    assert all(p["price"] > 0 and len(p["pieces"]) == 4 for p in r["items"])
    assert c.get("/api/products", params={"category": "Festive"}).json()["count"] == 1
    prices = [p["price"] for p in c.get("/api/products", params={"sort": "price-asc"}).json()["items"]]
    assert prices == sorted(prices)
    assert c.get("/api/products/emerald-wool-coat-set").json()["related"]
    assert c.get("/api/products/nope").status_code == 404


def test_wallet_starts_at_50000():
    w = new_wallet()
    assert w["balance"] == 50000.0
    assert c.post("/api/wallet/balance", json={"token": w["token"]}).json()["balance"] == 50000.0


def test_tampered_wallet_rejected():
    w = new_wallet()
    body, sig = w["token"].split(".")
    forged = sign_wallet("w_x", 99_999_999_00).split(".")[0] + "." + sig
    assert c.post("/api/wallet/balance", json={"token": forged}).status_code == 401


def test_checkout_deducts_server_price():
    w = new_wallet()
    r = c.post("/api/checkout", json={"wallet_token": w["token"], "shipping": SHIP, "card": CARD,
                                      "items": [{"slug": "emerald-wool-coat-set", "size": "M", "quantity": 2}]})
    assert r.status_code == 200, r.text
    o = r.json()
    assert o["total"] == 298.0 and o["card_last4"] == "4242"
    assert o["wallet"]["balance"] == 50000.0 - 298.0
    assert o["order_id"].startswith("HV-")


def test_real_card_refused():
    w = new_wallet()
    bad = dict(CARD, number="4111 1111 1111 1111")
    r = c.post("/api/checkout", json={"wallet_token": w["token"], "shipping": SHIP, "card": bad,
                                      "items": [{"slug": "teal-kimono-set", "size": "S", "quantity": 1}]})
    assert r.status_code == 422


def test_insufficient_balance():
    token = sign_wallet("w_low", 5000)  # $50
    r = c.post("/api/checkout", json={"wallet_token": token, "shipping": SHIP, "card": CARD,
                                      "items": [{"slug": "teal-kimono-set", "size": "S", "quantity": 1}]})
    assert r.status_code == 402


def test_validation_errors():
    w = new_wallet()
    r = c.post("/api/checkout", json={"wallet_token": w["token"], "card": CARD,
                                      "shipping": dict(SHIP, email="not-an-email"),
                                      "items": [{"slug": "teal-kimono-set", "size": "S", "quantity": 1}]})
    assert r.status_code == 422
    r = c.post("/api/checkout", json={"wallet_token": w["token"], "card": CARD, "shipping": SHIP,
                                      "items": [{"slug": "teal-kimono-set", "size": "XXL", "quantity": 1}]})
    assert r.status_code == 422
    r = c.post("/api/checkout", json={"wallet_token": w["token"], "card": dict(CARD, expiry="01/20"), "shipping": SHIP,
                                      "items": [{"slug": "teal-kimono-set", "size": "S", "quantity": 1}]})
    assert r.status_code == 422


def test_contact_inbox(monkeypatch):
    monkeypatch.setenv("ADMIN_KEY", "test-key-123")
    monkeypatch.delenv("BLOB_READ_WRITE_TOKEN", raising=False)
    msg = {"name": "Sara Ali", "email": "sara@example.com", "message": "Do you ship to Dubai?"}
    r = c.post("/api/contact", json=msg); assert r.status_code == 200
    mid = r.json()["message_id"]
    assert c.post("/api/contact", json={**msg, "email": "bad"}).status_code == 422
    assert c.post("/api/contact", json={**msg, "message": "hi"}).status_code == 422
    # spam trap: accepted but not stored
    c.post("/api/contact", json={**msg, "website": "http://spam"})
    assert c.get("/api/inbox").status_code == 401
    assert c.get("/api/inbox", headers={"X-Admin-Key": "wrong"}).status_code == 401
    items = c.get("/api/inbox", headers={"X-Admin-Key": "test-key-123"}).json()
    assert [m["id"] for m in items].count(mid) == 1 and len(items) == 1
    assert items[0]["email"] == "sara@example.com"
    assert c.delete(f"/api/inbox/{mid}").status_code == 401
    assert c.delete(f"/api/inbox/{mid}", headers={"X-Admin-Key": "test-key-123"}).status_code == 200
    assert c.get("/api/inbox", headers={"X-Admin-Key": "test-key-123"}).json() == []
    assert c.delete("/api/inbox/../x", headers={"X-Admin-Key": "test-key-123"}).status_code == 404
