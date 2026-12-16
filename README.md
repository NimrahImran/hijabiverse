<div align="center">

<img src="assets/brand/logo-glass.png" alt="Hijabiverse" width="260">

# Hijabiverse

**A modest fashion storefront where every set arrives complete: coat, inner, trousers and a matching hijab.**

[Live store](https://hijabiverse.vercel.app) · [API docs](https://hijabiverse.vercel.app/api/docs) · [ReDoc](https://hijabiverse.vercel.app/api/redoc)

</div>

![Hijabiverse home page](docs/screenshots/home.jpg)

## Highlights

- **19 four-piece looks** across Coats & Trenches, Blazer Sets, Soft Layers and Festive, each with a model photo and every piece shown separately.
- **Add-to-bag animation**: a branded Hijabiverse shopping bag rises, the outfit drops into it, and the bag flies to the header.
- **"Dress-on" gallery**: switch between the full look and each piece with a reveal transition.
- **$50,000 demo wallet** with prices in USD. The balance lives in an **HMAC-signed token**, so it can't be edited in the browser.
- **Server-side checkout**: prices, sizes, quantities, shipping details and the demo card are all validated by the API. Real card numbers are refused.
- Order receipts, order history, wallet reset, search, category filters and sorting.
- Shipping, return and exchange, refund, payment and privacy pages, plus a contact form whose messages land in a private, password-protected store inbox.
- Teal glass and gold theme, fully responsive, keyboard accessible and respects reduced motion.

| Product page | Shopping bag |
|---|---|
| ![Product page](docs/screenshots/product.jpg) | ![Shopping bag](docs/screenshots/bag.jpg) |

![Mobile views](docs/screenshots/mobile.jpg)

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript (single-page app, hash routing) |
| Backend | Python, FastAPI, Pydantic v2 |
| Security | HMAC-SHA256 signed wallet tokens, server-side price checks |
| Testing | Pytest API tests, Playwright end-to-end tests (desktop and mobile) |
| Hosting | Vercel (static site + serverless Python functions) |

## API

Interactive documentation: **[/api/docs](https://hijabiverse.vercel.app/api/docs)**

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Service status |
| GET | `/api/categories` | Categories with product counts |
| GET | `/api/products?category=&q=&sort=` | List, filter, search and sort products |
| GET | `/api/products/{slug}` | One product with related items |
| POST | `/api/wallet` | Create a new $50,000 demo wallet |
| POST | `/api/wallet/balance` | Verify a wallet token and read its balance |
| POST | `/api/checkout` | Validate the cart and pay from the wallet |
| POST | `/api/contact` | Send a message (saved to a private Vercel Blob inbox) |
| GET | `/api/inbox` | Read messages, newest first (owner only, `X-Admin-Key` header) |
| DELETE | `/api/inbox/{id}` | Delete a message (owner only) |

### Demo payment

Use card **4242 4242 4242 4242** (or 5555 5555 5555 4444), any future expiry date and any 3-digit CVC. No real money is ever charged.

## Run locally

```bash
pip install -r requirements.txt uvicorn
python dev_server.py          # http://localhost:8000
python -m pytest -q tests     # API tests
```

## Project structure

```
├── index.html            # storefront shell
├── assets/
│   ├── css/style.css     # theme and layout
│   ├── js/app.js         # pages, cart, bag animation, checkout
│   ├── products/         # model photos and piece images
│   └── brand/            # logo, symbol, icons
├── api/
│   ├── index.py          # FastAPI app (wallet, checkout, contact)
│   ├── inbox.py          # Private message inbox (Vercel Blob)
│   └── catalog.py        # product catalogue
├── tests/test_api.py
└── vercel.json
```

## Author

Designed and built by **Nimra Imran**, including the Hijabiverse brand identity.

---

*Portfolio project. Product photos were created with AI image tools; the store does not take real payments.*
