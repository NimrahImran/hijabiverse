"""Hijabiverse Store API.

Serverless FastAPI app (Vercel). Stateless by design: the demo wallet balance lives in a
signed token kept by the browser, so prices and balances can't be edited on the client.
"""
import base64, hashlib, hmac, json, os, re, secrets, time, urllib.error, urllib.request
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

try:
    from .catalog import PRODUCTS, BY_SLUG, CATEGORIES, SIZES
except ImportError:  # running as a plain module
    from catalog import PRODUCTS, BY_SLUG, CATEGORIES, SIZES

APP_VERSION = "1.0.0"
START_BALANCE_CENTS = 50_000_00
SECRET = os.environ.get("WALLET_SECRET", "dev-only-secret-change-me").encode()
DEMO_CARDS = {"4242424242424242", "5555555555554444"}

app = FastAPI(
    title="Hijabiverse Store API",
    version=APP_VERSION,
    description=(
        "Backend for **Hijabiverse**, a modest fashion demo store.\n\n"
        "* Product catalogue with four-piece sets\n"
        "* A **$50,000 demo wallet** carried in an HMAC-signed token (no database, nothing editable on the client)\n"
        "* Server-side checkout: prices, sizes, stock limits, shipping details and the demo card are all validated here\n\n"
        "Demo cards: `4242 4242 4242 4242` or `5555 5555 5555 4444`, any future expiry, any 3-digit CVC. "
        "No real payment is ever taken."
    ),
    docs_url="/api/docs", redoc_url="/api/redoc", openapi_url="/api/openapi.json",
    contact={"name": "Hijabiverse"},
    openapi_tags=[
        {"name": "Catalogue", "description": "Browse products and categories"},
        {"name": "Wallet", "description": "Demo wallet with a signed balance"},
        {"name": "Checkout", "description": "Validate a cart and place a demo order"},
        {"name": "Contact", "description": "Customer messages"},
        {"name": "System", "description": "Health and version"},
    ],
)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=["*"])


# ---------------- wallet token ----------------
def _b64(b: bytes) -> str: return base64.urlsafe_b64encode(b).decode().rstrip("=")
def _unb64(s: str) -> bytes: return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))

def sign_wallet(wallet_id: str, balance_cents: int, orders: int = 0) -> str:
    body = _b64(json.dumps({"wid": wallet_id, "bal": balance_cents, "n": orders, "iat": int(time.time())},
                           separators=(",", ":")).encode())
    sig = _b64(hmac.new(SECRET, body.encode(), hashlib.sha256).digest())
    return f"{body}.{sig}"

def read_wallet(token: str) -> dict:
    try:
        body, sig = token.split(".")
        good = _b64(hmac.new(SECRET, body.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, good):
            raise ValueError
        data = json.loads(_unb64(body))
        assert isinstance(data["bal"], int) and data["bal"] >= 0
        return data
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid wallet token. Reset your demo wallet and try again.")


# ---------------- models ----------------
class Wallet(BaseModel):
    wallet_id: str
    balance: float = Field(description="Balance in USD")
    currency: str = "USD"
    orders: int
    token: str

class WalletRequest(BaseModel):
    token: str

class CartItem(BaseModel):
    slug: str
    size: str
    quantity: int = Field(ge=1, le=5)

class Shipping(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=120)
    phone: str = Field(max_length=20)
    address: str = Field(min_length=5, max_length=160)
    city: str = Field(min_length=2, max_length=60)
    country: str = Field(min_length=2, max_length=60)
    postal_code: str = Field(min_length=3, max_length=12)

    @field_validator("email")
    @classmethod
    def _email(cls, v):
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[A-Za-z]{2,}", v.strip()):
            raise ValueError("Enter a valid email address")
        return v.strip()

    @field_validator("phone")
    @classmethod
    def _phone(cls, v):
        digits = re.sub(r"\D", "", v)
        if not 7 <= len(digits) <= 15:
            raise ValueError("Enter a valid phone number")
        return v.strip()

class Card(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    number: str
    expiry: str = Field(description="MM/YY")
    cvc: str

class CheckoutRequest(BaseModel):
    wallet_token: str
    items: List[CartItem] = Field(min_length=1, max_length=20)
    shipping: Shipping
    card: Card

class OrderLine(BaseModel):
    slug: str
    name: str
    size: str
    quantity: int
    unit_price: float
    line_total: float
    image: str

class Order(BaseModel):
    order_id: str
    placed_at: str
    lines: List[OrderLine]
    subtotal: float
    shipping: float
    total: float
    currency: str = "USD"
    card_last4: str
    ship_to: dict
    estimated_delivery: str
    wallet: Wallet

class ContactRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=120)
    message: str = Field(min_length=10, max_length=2000)


def _wallet_out(data: dict, token: str) -> Wallet:
    return Wallet(wallet_id=data["wid"], balance=data["bal"] / 100, orders=data.get("n", 0), token=token)

def _check_card(card: Card) -> str:
    number = re.sub(r"\D", "", card.number)
    if number not in DEMO_CARDS:
        raise HTTPException(422, "This is a demo store. Please use the demo card 4242 4242 4242 4242.")
    m = re.fullmatch(r"\s*(\d{2})\s*/\s*(\d{2})\s*", card.expiry)
    if not m:
        raise HTTPException(422, "Expiry must be in MM/YY format.")
    mm, yy = int(m.group(1)), 2000 + int(m.group(2))
    now = datetime.now(timezone.utc)
    if not 1 <= mm <= 12 or (yy, mm) < (now.year, now.month):
        raise HTTPException(422, "Card has expired. Use any future date.")
    if not re.fullmatch(r"\d{3,4}", card.cvc.strip()):
        raise HTTPException(422, "CVC must be 3 or 4 digits.")
    return number[-4:]


# ---------------- routes ----------------
@app.get("/api/health", tags=["System"])
def health():
    return {"status": "ok", "service": "hijabiverse-api", "version": APP_VERSION,
            "time": datetime.now(timezone.utc).isoformat()}

@app.get("/api/categories", tags=["Catalogue"])
def categories():
    return [{"name": c, "count": sum(p["category"] == c for p in PRODUCTS)} for c in CATEGORIES]

@app.get("/api/products", tags=["Catalogue"])
def products(category: Optional[str] = None, q: Optional[str] = Query(None, max_length=60),
             sort: str = Query("featured", pattern="^(featured|price-asc|price-desc|name)$")):
    items = PRODUCTS
    if category:
        items = [p for p in items if p["category"].lower() == category.lower()]
    if q:
        ql = q.lower()
        items = [p for p in items if ql in p["name"].lower() or ql in p["colour"].lower() or ql in p["category"].lower()]
    if sort == "price-asc": items = sorted(items, key=lambda p: p["price"])
    elif sort == "price-desc": items = sorted(items, key=lambda p: -p["price"])
    elif sort == "name": items = sorted(items, key=lambda p: p["name"])
    return {"count": len(items), "items": items}

@app.get("/api/products/{slug}", tags=["Catalogue"])
def product(slug: str):
    p = BY_SLUG.get(slug)
    if not p:
        raise HTTPException(404, "Product not found")
    related = [r for r in PRODUCTS if r["category"] == p["category"] and r["slug"] != slug][:4]
    return {**p, "related": related}

@app.post("/api/wallet", response_model=Wallet, tags=["Wallet"], summary="Create a new $50,000 demo wallet")
def create_wallet():
    wid = "w_" + secrets.token_hex(6)
    token = sign_wallet(wid, START_BALANCE_CENTS)
    return _wallet_out(read_wallet(token), token)

@app.post("/api/wallet/balance", response_model=Wallet, tags=["Wallet"], summary="Verify a wallet token and read its balance")
def wallet_balance(req: WalletRequest):
    data = read_wallet(req.token)
    return _wallet_out(data, req.token)

@app.post("/api/checkout", response_model=Order, tags=["Checkout"], summary="Place a demo order paid from the wallet")
def checkout(req: CheckoutRequest):
    wallet = read_wallet(req.wallet_token)
    last4 = _check_card(req.card)
    lines, subtotal = [], 0
    for it in req.items:
        p = BY_SLUG.get(it.slug)
        if not p:
            raise HTTPException(422, f"Unknown product: {it.slug}")
        if it.size not in SIZES:
            raise HTTPException(422, f"Size {it.size} is not available for {p['name']}")
        unit = int(round(p["price"] * 100))
        subtotal += unit * it.quantity
        lines.append(OrderLine(slug=p["slug"], name=p["name"], size=it.size, quantity=it.quantity,
                               unit_price=unit / 100, line_total=unit * it.quantity / 100, image=p["thumbnail"]))
    shipping_cents = 0
    total = subtotal + shipping_cents
    if total > wallet["bal"]:
        raise HTTPException(402, f"Not enough balance. Wallet has ${wallet['bal'] / 100:,.2f}, order total is ${total / 100:,.2f}.")
    new_bal = wallet["bal"] - total
    token = sign_wallet(wallet["wid"], new_bal, wallet.get("n", 0) + 1)
    now = datetime.now(timezone.utc)
    oid = f"HV-{now:%y%m%d}-{secrets.token_hex(3).upper()}"
    return Order(order_id=oid, placed_at=now.isoformat(), lines=lines, subtotal=subtotal / 100,
                 shipping=shipping_cents / 100, total=total / 100, card_last4=last4,
                 ship_to={"name": req.shipping.full_name, "city": req.shipping.city, "country": req.shipping.country},
                 estimated_delivery="5–7 business days", wallet=_wallet_out(read_wallet(token), token))

@app.post("/api/contact", tags=["Contact"], summary="Send a message to the Hijabiverse team")
def contact(req: ContactRequest):
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[A-Za-z]{2,}", req.email.strip()):
        raise HTTPException(422, "Enter a valid email address")
    inbox = os.environ.get("CONTACT_INBOX")
    if not inbox:
        raise HTTPException(503, "The contact form is being set up. Please try again later.")
    payload = json.dumps({"name": req.name, "email": req.email, "message": req.message,
                          "_subject": "New message from Hijabiverse", "_template": "table",
                          "_captcha": "false"}).encode()
    site = os.environ.get("SITE_URL", "https://hijabiverse.vercel.app")
    r = urllib.request.Request(f"https://formsubmit.co/ajax/{inbox}", data=payload, method="POST", headers={
        "Content-Type": "application/json", "Accept": "application/json",
        "Origin": site, "Referer": site + "/",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"})
    body, last_err = None, None
    for attempt in range(2):
        try:
            with urllib.request.urlopen(r, timeout=25) as resp:
                body = json.loads(resp.read().decode() or "{}")
            break
        except urllib.error.HTTPError as e:
            last_err = f"HTTP {e.code}: {e.read()[:300]!r}"
            break
        except Exception as e:
            last_err = repr(e)
    if body is None:
        print(f"[contact] FormSubmit error: {last_err}")
        raise HTTPException(502, "Could not send your message right now. Please try again in a minute.")
    ok = str(body.get("success", "")).lower() == "true"
    if not ok:
        msg = str(body.get("message", ""))
        print(f"[contact] FormSubmit replied: {msg[:300]}")
        if "activat" in msg.lower():
            # First message ever: FormSubmit sends an activation email to the store inbox.
            return {"status": "pending_activation"}
        raise HTTPException(502, "Could not send your message right now. Please try again.")
    return {"status": "sent"}
