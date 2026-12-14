"""Hijabiverse product catalogue (single source of truth for prices)."""

SIZES = ["XS", "S", "M", "L", "XL"]

_RAW = [
    # slug, name, category, price (USD), colour, coat, inner, trousers, hijab, fabric, badge
    ("emerald-wool-coat-set", "Emerald Wool Coat Set", "Coats & Trenches", 149, "Emerald",
     "Long wool-blend coat with notch lapels and side pockets", "Soft black crew-neck inner", "Black straight-leg trousers",
     "Emerald chiffon hijab", "Wool blend coat, crepe inner and trousers, chiffon hijab", "Bestseller"),
    ("olive-trench-set", "Olive Belted Trench Set", "Coats & Trenches", 139, "Olive",
     "Double-breasted belted trench with storm flap and cuff straps", "Ivory puff-sleeve blouse", "Beige wide-leg pleated trousers",
     "Olive chiffon hijab", "Gabardine trench, crepe blouse and trousers, chiffon hijab", "New"),
    ("camel-wool-coat-set", "Camel Wool Coat Set", "Coats & Trenches", 149, "Camel",
     "Double-breasted camel coat with flap pockets", "Ribbed beige mock-neck knit", "Cream wide-leg trousers",
     "Chocolate chiffon hijab", "Wool blend coat, ribbed knit, crepe trousers, chiffon hijab", None),
    ("taupe-trench-set", "Taupe Trench Set", "Coats & Trenches", 139, "Taupe",
     "Belted taupe trench with epaulettes", "Black long-sleeve inner", "Taupe tailored trousers",
     "Taupe chiffon hijab", "Cotton-blend trench, jersey inner, crepe trousers, chiffon hijab", None),
    ("mocha-suede-coat-set", "Mocha Suede Coat Set", "Coats & Trenches", 159, "Mocha",
     "Longline faux-suede coat with flap pockets", "Cream knit inner", "Brown tailored trousers",
     "Caramel chiffon hijab", "Faux suede coat, fine knit, crepe trousers, chiffon hijab", "New"),
    ("powder-blue-blazer-set", "Powder Blue Blazer Set", "Blazer Sets", 119, "Powder blue",
     "Double-breasted blazer with pearl-tone buttons", "White crew-neck inner", "Matching straight-leg trousers",
     "Soft grey chiffon hijab", "Stretch crepe suiting, jersey inner, chiffon hijab", "Bestseller"),
    ("sage-blazer-set", "Sage Blazer Set", "Blazer Sets", 119, "Sage",
     "Longline open blazer with flap pockets", "Ivory pleated-neck blouse", "Sage wide-leg trousers",
     "Mint chiffon hijab", "Linen-look crepe suiting, satin blouse, chiffon hijab", None),
    ("noir-blazer-set", "Noir Blazer Set", "Blazer Sets", 119, "Black",
     "Tailored longline black blazer", "White satin pleated blouse", "Black wide-leg trousers",
     "Rose chiffon hijab", "Stretch crepe suiting, satin blouse, chiffon hijab", None),
    ("navy-cape-blazer-set", "Navy Cape Blazer Set", "Blazer Sets", 129, "Navy",
     "Cape-sleeve blazer with a sharp lapel", "Light blue button-down shirt", "Navy wide-leg trousers",
     "Ivory chiffon hijab", "Structured suiting, cotton poplin shirt, chiffon hijab", "New"),
    ("lavender-blazer-set", "Lavender Blazer Set", "Blazer Sets", 115, "Lavender",
     "Single-breasted lavender blazer", "White gathered-neck top", "Lavender cigarette trousers",
     "Lilac chiffon hijab", "Stretch crepe suiting, georgette top, chiffon hijab", None),
    ("terracotta-blazer-set", "Terracotta Blazer Set", "Blazer Sets", 119, "Terracotta",
     "One-button terracotta blazer", "Cream cowl-neck blouse", "Matching tailored trousers",
     "Sand chiffon hijab", "Stretch crepe suiting, satin blouse, chiffon hijab", None),
    ("burgundy-peplum-set", "Burgundy Peplum Set", "Blazer Sets", 125, "Burgundy",
     "Fitted peplum jacket with a flared waist", "Black crew-neck inner", "Burgundy wide trousers",
     "Nude chiffon hijab", "Crepe suiting, jersey inner, chiffon hijab", None),
    ("cream-boucle-set", "Cream Bouclé Set", "Blazer Sets", 135, "Cream",
     "Textured bouclé jacket with covered buttons", "Beige fine-knit inner", "Cream wide-leg trousers",
     "White chiffon hijab", "Bouclé jacket, fine knit, crepe trousers, chiffon hijab", None),
    ("blush-pearl-jacket-set", "Blush Pearl Jacket Set", "Blazer Sets", 129, "Blush",
     "Cropped tweed jacket with pearl buttons", "White mock-neck blouse", "Blush pleated palazzo trousers",
     "Dove grey chiffon hijab", "Tweed jacket, georgette blouse, crepe trousers, chiffon hijab", "New"),
    ("teal-kimono-set", "Teal Kimono Set", "Soft Layers", 105, "Teal",
     "Flowing open-front kimono jacket", "White long-sleeve inner", "White wide-leg trousers",
     "Teal chiffon hijab", "Airy crinkle crepe, jersey inner, chiffon hijab", "Bestseller"),
    ("saffron-cardigan-set", "Saffron Knit Cardigan Set", "Soft Layers", 109, "Saffron",
     "Ankle-length ribbed knit cardigan coat", "Cream relaxed sweatshirt", "Brown tailored trousers",
     "Mustard chiffon hijab", "Chunky rib knit, cotton fleece, crepe trousers, chiffon hijab", None),
    ("charcoal-shrug-set", "Charcoal Belted Shrug Set", "Soft Layers", 109, "Charcoal",
     "Long open-front belted shrug", "White georgette inner", "Grey tailored trousers",
     "Black chiffon hijab", "Melange knit shrug, georgette inner, suiting trousers, chiffon hijab", None),
    ("denim-longline-set", "Denim Longline Set", "Soft Layers", 99, "Light denim",
     "Light-wash longline denim jacket", "White long-sleeve inner", "White wide trousers",
     "Sky blue chiffon hijab", "Washed cotton denim, jersey inner, crepe trousers, chiffon hijab", None),
    ("velvet-maroon-festive-set", "Velvet Maroon Festive Set", "Festive", 179, "Maroon",
     "Velvet long jacket with gold-thread embroidered trims", "Ivory silk-satin inner", "Maroon tailored trousers",
     "Champagne gold chiffon hijab", "Micro velvet jacket, silk-satin inner, crepe trousers, chiffon hijab", "Limited"),
]


def _build():
    items = []
    for i, r in enumerate(_RAW):
        slug, name, cat, price, colour, coat, inner, trousers, hijab, fabric, badge = r
        base = f"/assets/products/{slug}"
        items.append({
            "id": i + 1,
            "slug": slug,
            "name": name,
            "category": cat,
            "price": float(price),
            "currency": "USD",
            "colour": colour,
            "badge": badge,
            "sizes": SIZES,
            "pieces": [
                {"type": "Coat / jacket", "description": coat, "image": f"{base}/coat.webp"},
                {"type": "Inner", "description": inner, "image": f"{base}/inner.webp"},
                {"type": "Trousers", "description": trousers, "image": f"{base}/trousers.webp"},
                {"type": "Hijab", "description": hijab, "image": f"{base}/hijab.webp"},
            ],
            "fabric": fabric,
            "image": f"{base}/model.webp",
            "thumbnail": f"{base}/model-sm.webp",
            "description": (f"A complete four-piece look in {colour.lower()}: {coat.lower()}, "
                            f"{inner.lower()}, {trousers.lower()} and a matching {hijab.lower()}. "
                            "Styled head to toe so you never have to hunt for the right match."),
        })
    return items


PRODUCTS = _build()
BY_SLUG = {p["slug"]: p for p in PRODUCTS}
CATEGORIES = sorted({p["category"] for p in PRODUCTS}, key=["Coats & Trenches", "Blazer Sets", "Soft Layers", "Festive"].index)
