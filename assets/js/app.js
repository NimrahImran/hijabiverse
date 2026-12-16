/* Hijabiverse storefront — vanilla JS single-page app */
(() => {
  "use strict";
  const API = "/api";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const main = $("#main");
  const money = n => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- data ---------------- */
  let products = [];
  const bySlug = {};
  async function api(path, opts = {}) {
    const res = await fetch(API + path, { headers: { "Content-Type": "application/json" }, ...opts });
    let data = null;
    try { data = await res.json(); } catch { /* no body */ }
    if (!res.ok) {
      let msg = "Something went wrong. Please try again.";
      if (data && typeof data.detail === "string") msg = data.detail;
      else if (data && Array.isArray(data.detail) && data.detail[0]) msg = data.detail[0].msg.replace(/^Value error, /, "");
      const e = new Error(msg); e.status = res.status; throw e;
    }
    return data;
  }
  async function loadProducts() {
    if (products.length) return products;
    const d = await api("/products");
    products = d.items; products.forEach(p => (bySlug[p.slug] = p));
    return products;
  }

  /* ---------------- wallet ---------------- */
  let wallet = store.get("hv_wallet", null);
  async function ensureWallet() {
    if (wallet && wallet.token) {
      try { wallet = await api("/wallet/balance", { method: "POST", body: JSON.stringify({ token: wallet.token }) }); }
      catch { wallet = null; }
    }
    if (!wallet) wallet = await api("/wallet", { method: "POST" });
    store.set("hv_wallet", wallet); paintWallet();
  }
  function paintWallet() { if (wallet) $("#walletBal").textContent = money(wallet.balance); }
  async function resetWallet() {
    wallet = await api("/wallet", { method: "POST" }); store.set("hv_wallet", wallet); paintWallet();
    toast("Demo wallet reset to <b>$50,000.00</b>");
  }

  /* ---------------- cart ---------------- */
  let cart = store.get("hv_cart", []);
  const saveCart = () => { store.set("hv_cart", cart); paintCount(); };
  const cartQty = () => cart.reduce((a, l) => a + l.qty, 0);
  const cartTotal = () => cart.reduce((a, l) => a + (bySlug[l.slug] ? bySlug[l.slug].price * l.qty : 0), 0);
  function paintCount(pop) {
    const b = $("#cartCount"), n = cartQty();
    b.hidden = n === 0; b.textContent = n;
    if (pop) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
  }
  function addToCart(slug, size, qty) {
    const ex = cart.find(l => l.slug === slug && l.size === size);
    if (ex) ex.qty = Math.min(5, ex.qty + qty); else cart.push({ slug, size, qty });
    saveCart();
  }
  // Drop bag lines whose product no longer exists, so the badge always matches what the bag shows.
  function cleanCart() {
    if (!products.length) return;
    const kept = cart.filter(l => bySlug[l.slug] && l.qty > 0);
    if (kept.length !== cart.length) { cart = kept; saveCart(); }
  }
  async function renderCart() {
    const box = $("#cartItems"), foot = $("#cartFoot");
    if (!products.length) {
      box.innerHTML = `<p style="text-align:center;color:var(--muted);padding:40px 0">Loading your bag…</p>`; foot.innerHTML = "";
      try { await loadProducts(); } catch { box.innerHTML = `<p style="text-align:center;color:var(--muted);padding:40px 0">Couldn't load your bag. Please check your connection.</p>`; return; }
    }
    cleanCart();
    if (!cart.length) {
      box.innerHTML = `<div class="cart-empty"><img src="/assets/brand/symbol-deep.png" alt=""><p class="serif" style="font-size:24px;color:var(--ink);margin:0">Your bag is empty</p><p>Find a look you love and it will wait here.</p><a class="btn btn-dark" href="#/shop" data-close>Shop the collection</a></div>`;
      foot.innerHTML = ""; return;
    }
    box.innerHTML = cart.map((l, i) => {
      const p = bySlug[l.slug];
      return `<div class="line"><img src="${p.thumbnail}" alt="">
        <div><div class="nm">${esc(p.name)}</div><div class="meta">Size ${esc(l.size)} · ${money(p.price)}</div>
          <div class="qty" role="group" aria-label="Quantity"><button data-q="${i}" data-d="-1" aria-label="Decrease">−</button><span>${l.qty}</span><button data-q="${i}" data-d="1" aria-label="Increase">+</button></div>
          <button class="rm" data-rm="${i}">Remove</button></div>
        <div class="lt">${money(p.price * l.qty)}</div></div>`;
    }).join("");
    foot.innerHTML = `<div class="row"><span>Subtotal</span><span>${money(cartTotal())}</span></div>
      <div class="row"><span>Shipping</span><span>Free</span></div>
      <div class="row total"><span>Total</span><span>${money(cartTotal())}</span></div>
      <a class="btn btn-gold btn-block" href="#/checkout" data-close style="margin-top:16px">Checkout</a>
      <p style="text-align:center;font-size:12.5px;color:var(--muted);margin:10px 0 0">Paid from your demo wallet · ${wallet ? money(wallet.balance) : ""}</p>`;
  }
  $("#cartItems").addEventListener("click", e => {
    const q = e.target.closest("[data-q]"), r = e.target.closest("[data-rm]");
    if (q) { const l = cart[+q.dataset.q]; l.qty = Math.max(1, Math.min(5, l.qty + +q.dataset.d)); saveCart(); renderCart(); }
    if (r) { cart.splice(+r.dataset.rm, 1); saveCart(); renderCart(); }
  });

  /* ---------------- overlays ---------------- */
  const scrim = $("#scrim");
  function openPanel(el) { el.classList.add("open"); el.setAttribute("aria-hidden", "false"); scrim.classList.add("show"); document.body.style.overflow = "hidden"; }
  function closePanels() { $$(".cart,.drawer-nav").forEach(x => { x.classList.remove("open"); x.setAttribute("aria-hidden", "true"); }); scrim.classList.remove("show"); document.body.style.overflow = ""; }
  scrim.onclick = closePanels;
  document.addEventListener("click", e => { if (e.target.closest("[data-close]")) closePanels(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closePanels(); });
  $("#cartBtn").onclick = () => { renderCart(); openPanel($("#cart")); };
  $("#menuBtn").onclick = () => openPanel($("#drawerNav"));
  $("#searchBtn").onclick = () => { const b = $("#searchBar"); b.classList.toggle("open"); if (b.classList.contains("open")) setTimeout(() => $("#searchInput").focus(), 250); };
  $("#searchForm").onsubmit = e => { e.preventDefault(); const q = $("#searchInput").value.trim(); $("#searchBar").classList.remove("open"); location.hash = "#/shop?q=" + encodeURIComponent(q); };

  let toastT;
  function toast(html) { const t = $("#toast"); t.innerHTML = html; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600); }

  /* ---------------- add-to-bag animation ---------------- */
  const BAG_SVG = `<svg viewBox="0 0 160 190" aria-hidden="true">
    <path class="h1" d="M52 60 C52 22 108 22 108 60" fill="none" stroke="#C9A45C" stroke-width="6" stroke-linecap="round"/>
    <path d="M22 56 H138 L148 182 H12 Z" fill="#0B4A42"/><path d="M22 56 H138 L141 92 H19 Z" fill="#0E6B5E" opacity=".55"/>
    <path d="M22 56 H138" stroke="#C9A45C" stroke-width="2"/>
    <image href="/assets/brand/symbol-gold.png" x="52" y="96" width="56" height="64"/>
    <circle cx="52" cy="64" r="4" fill="#C9A45C"/><circle cx="108" cy="64" r="4" fill="#C9A45C"/></svg>`;
  async function bagAnimation(imgSrc, fromEl) {
    if (reduceMotion || !fromEl || !Element.prototype.animate) return;
    const bag = document.createElement("div"); bag.className = "bag-fly"; bag.innerHTML = BAG_SVG; document.body.appendChild(bag);
    const fr = fromEl.getBoundingClientRect();
    const fly = document.createElement("img"); fly.className = "flyer"; fly.src = imgSrc; fly.alt = "";
    const w = Math.min(160, fr.width * .55), h = w * 1.25;
    Object.assign(fly.style, { width: w + "px", height: h + "px", left: fr.left + fr.width / 2 - w / 2 + "px", top: fr.top + fr.height / 2 - h / 2 + "px" });
    document.body.appendChild(fly);
    // 1. bag rises
    await bag.animate([{ transform: "translateY(0)" }, { transform: "translateY(-300px)" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1.2)", fill: "forwards" }).finished;
    // 2. suit flies into the bag mouth
    const br = bag.getBoundingClientRect();
    const tx = br.left + br.width / 2 - (fr.left + fr.width / 2), ty = br.top + 40 - (fr.top + fr.height / 2);
    await fly.animate([
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${tx * .55}px,${ty * .55 - 120}px) scale(.75) rotate(-8deg)`, opacity: 1, offset: .55 },
      { transform: `translate(${tx}px,${ty}px) scale(.18) rotate(6deg)`, opacity: .2 }],
      { duration: 650, easing: "cubic-bezier(.45,0,.4,1)", fill: "forwards" }).finished;
    fly.remove();
    // 3. bag bounces as the suit lands
    await bag.animate([{ transform: "translateY(-300px) scale(1)" }, { transform: "translateY(-292px) scale(1.08,.92)" }, { transform: "translateY(-300px) scale(1)" }], { duration: 260, fill: "forwards" }).finished;
    // 4. bag flies to the header bag icon
    const cr = $("#cartBtn").getBoundingClientRect(), nb = bag.getBoundingClientRect();
    const dx = cr.left + cr.width / 2 - (nb.left + nb.width / 2), dy = cr.top + cr.height / 2 - (nb.top + nb.height / 2);
    await bag.animate([{ transform: "translateY(-300px) scale(1)", opacity: 1 }, { transform: `translate(${dx}px,${dy - 300}px) scale(.15)`, opacity: .3 }],
      { duration: 560, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" }).finished;
    bag.remove();
  }

  /* ---------------- views ---------------- */
  const card = p => `<a class="card" href="#/product/${p.slug}">
      <div class="card-img">${p.badge ? `<span class="tag">${esc(p.badge)}</span>` : ""}
        <img class="main" src="${p.thumbnail}" alt="${esc(p.name)}" loading="lazy" width="480" height="600">
        <img class="alt" src="${p.pieces[0].image}" alt="" loading="lazy">
        <button class="quick" data-quick="${p.slug}" type="button">Quick add · size M</button></div>
      <div class="card-body"><div class="card-name">${esc(p.name)}</div><div class="card-cat">${esc(p.category)}</div><div class="price">${money(p.price)}</div></div></a>`;
  const skeleton = n => `<div class="grid">${Array.from({ length: n }, () => `<div><div class="sk" style="aspect-ratio:4/5"></div><div class="sk" style="height:18px;margin:14px auto 0;width:70%"></div></div>`).join("")}</div>`;

  main.addEventListener("click", async e => {
    const q = e.target.closest("[data-quick]");
    if (!q) return;
    e.preventDefault(); e.stopPropagation();
    const p = bySlug[q.dataset.quick];
    addToCart(p.slug, "M", 1);
    await bagAnimation(p.thumbnail, q.closest(".card-img"));
    paintCount(true); toast(`<b>${esc(p.name)}</b> added to your bag`);
  });

  const SLIDES = [
    { slug: "emerald-wool-coat-set", eyebrow: "The emerald edit", h: "Quiet elegance,<br><em>made for you.</em>", p: "Long wool coats, soft inners and matching hijabs. Complete looks, styled head to toe." },
    { slug: "teal-kimono-set", eyebrow: "Soft layers", h: "Grace in<br><em>every layer.</em>", p: "Airy kimono jackets and relaxed knits for easy days, travel and slow weekends." },
    { slug: "velvet-maroon-festive-set", eyebrow: "Festive", h: "Velvet for<br><em>the evenings.</em>", p: "Rich velvet with gold-thread trims, made for dinners, Eid and celebrations." },
  ];
  let slideTimer;
  async function viewHome() {
    main.innerHTML = `<section class="hero glass"><div class="orb" style="width:520px;height:520px;left:-180px;bottom:-260px"></div>
        <div class="slides" id="slides"></div></section>
      <section class="perks"><div class="wrap">
        ${[["i-truck", "Free worldwide shipping", "On every order"], ["i-clock", "Delivery in 5–7 days", "Tracked to your door"], ["i-swap", "Easy 7-day exchange", "Size or colour"], ["i-lock", "Secure demo checkout", "$50,000 demo wallet"]]
        .map(([i, b, s]) => `<div class="perk"><svg class="icon"><use href="#${i}"/></svg><div><b>${b}</b><span>${s}</span></div></div>`).join("")}</div></section>
      <section class="section"><div class="wrap"><div class="sec-head"><div class="eyebrow">Just landed</div><h2>New arrivals</h2><div class="rule"></div></div>
        <div id="newGrid">${skeleton(8)}</div>
        <div style="text-align:center;margin-top:44px"><a class="btn btn-dark" href="#/shop">View all sets</a></div></div></section>
      <section class="section" style="padding-top:0"><div class="wrap"><div class="sec-head"><div class="eyebrow">Shop by mood</div><h2>Collections</h2><div class="rule"></div></div>
        <div class="collections" id="cols"></div></div></section>
      <section class="story glass"><div class="story-img"><img src="/assets/products/charcoal-shrug-set/model.webp" alt="Model wearing the charcoal shrug set" loading="lazy"></div>
        <div class="story-text"><img class="symbol" src="/assets/brand/symbol-gold.png" alt=""><div class="eyebrow" style="color:var(--mint)">Our promise</div>
          <h2>Modesty is<br><em>the new luxury.</em></h2>
          <p>Every Hijabiverse set arrives complete: the coat, the inner, the trousers and a hijab in the perfect shade. No more searching for the right match, just one beautiful, considered look.</p>
          <div style="margin-top:26px"><a class="btn btn-gold" href="#/page/about">Our story</a></div></div></section>`;
    await loadProducts();
    // slider
    const box = $("#slides");
    box.innerHTML = SLIDES.map((s, i) => `<div class="slide ${i ? "" : "on"}">
        <div class="slide-text"><div class="eyebrow">${s.eyebrow}</div><h1>${s.h}</h1><p>${s.p}</p>
          <div><a class="btn btn-gold" href="#/product/${s.slug}">Shop the look</a></div></div>
        <div class="slide-img"><img src="${bySlug[s.slug].image}" alt="${esc(bySlug[s.slug].name)}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></div></div>`).join("") +
      `<div class="slider-ctrl"><button class="arrow" data-s="-1" aria-label="Previous slide"><svg class="icon"><use href="#i-left"/></svg></button>
        <div class="dots">${SLIDES.map((_, i) => `<button data-d="${i}" class="${i ? "" : "on"}" aria-label="Slide ${i + 1}"></button>`).join("")}</div>
        <button class="arrow" data-s="1" aria-label="Next slide"><svg class="icon"><use href="#i-right"/></svg></button></div>`;
    let cur = 0;
    const go = n => { cur = (n + SLIDES.length) % SLIDES.length; $$(".slide", box).forEach((s, i) => s.classList.toggle("on", i === cur)); $$(".dots button", box).forEach((d, i) => d.classList.toggle("on", i === cur)); };
    const auto = () => { clearInterval(slideTimer); slideTimer = setInterval(() => go(cur + 1), 6500); };
    box.onclick = e => { const a = e.target.closest("[data-s]"), d = e.target.closest("[data-d]"); if (a) { go(cur + +a.dataset.s); auto(); } if (d) { go(+d.dataset.d); auto(); } };
    auto();
    const fresh = [...products.filter(p => p.badge === "New"), ...products.filter(p => p.badge !== "New")].slice(0, 8);
    $("#newGrid").innerHTML = `<div class="grid">${fresh.map(card).join("")}</div>`;
    const cols = [["Coats & Trenches", "mocha-suede-coat-set"], ["Blazer Sets", "navy-cape-blazer-set"], ["Soft Layers", "saffron-cardigan-set"], ["Festive", "velvet-maroon-festive-set"]];
    $("#cols").innerHTML = cols.map(([c, s]) => `<a class="col-card" href="#/shop?cat=${encodeURIComponent(c)}"><img src="${bySlug[s].image}" alt="" loading="lazy"><div><span>${products.filter(p => p.category === c).length} sets</span><h3>${c}</h3></div></a>`).join("");
  }

  async function viewShop(params) {
    const cat = params.get("cat") || "", q = params.get("q") || "", sort = params.get("sort") || "featured";
    main.innerHTML = `<section class="page-hero glass"><div class="orb" style="width:360px;height:360px;right:-120px;top:-160px"></div>
      <div class="wrap" style="position:relative"><div class="eyebrow" style="color:var(--mint)">${q ? "Search results" : "The collection"}</div><h1>${q ? `“${esc(q)}”` : esc(cat || "All sets")}</h1><p>Four-piece looks: coat, inner, trousers and hijab.</p></div></section>
      <div class="wrap"><div class="toolbar"><div class="chips" id="chips"></div>
        <label><span class="sr-only">Sort</span><select class="select" id="sort">
          <option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name A–Z</option></select></label></div>
        <div id="shopGrid">${skeleton(8)}</div><div style="height:80px"></div></div>`;
    const qs = new URLSearchParams(); if (cat) qs.set("category", cat); if (q) qs.set("q", q); qs.set("sort", sort);
    const [cats, res] = await Promise.all([api("/categories"), api("/products?" + qs), loadProducts()]);
    $("#chips").innerHTML = [`<a class="chip ${!cat ? "on" : ""}" href="#/shop">All</a>`, ...cats.map(c => `<a class="chip ${c.name === cat ? "on" : ""}" href="#/shop?cat=${encodeURIComponent(c.name)}">${c.name} (${c.count})</a>`)].join("");
    $("#sort").value = sort;
    $("#sort").onchange = e => { const p = new URLSearchParams(params); p.set("sort", e.target.value); location.hash = "#/shop?" + p; };
    $("#shopGrid").innerHTML = res.items.length ? `<div class="grid">${res.items.map(card).join("")}</div>`
      : `<div class="empty"><p class="serif" style="font-size:28px;color:var(--ink)">No sets match “${esc(q)}”</p><p>Try a colour like emerald, navy or camel.</p><a class="btn btn-dark" href="#/shop">See all sets</a></div>`;
  }

  async function viewProduct(slug) {
    main.innerHTML = `<div class="wrap"><div class="sk" style="height:600px;margin:30px 0"></div></div>`;
    let p;
    try { await loadProducts(); p = await api("/products/" + encodeURIComponent(slug)); }
    catch { return viewNotFound(); }
    document.title = `${p.name} — Hijabiverse`;
    const views = [{ src: p.image, label: "The look", piece: false }, ...p.pieces.map(x => ({ src: x.image, label: x.type.split(" ")[0], piece: true }))];
    let size = "", qty = 1;
    main.innerHTML = `<div class="wrap">
      <div class="crumbs"><a href="#/">Home</a> / <a href="#/shop?cat=${encodeURIComponent(p.category)}">${esc(p.category)}</a> / ${esc(p.name)}</div>
      <div class="pdp">
        <div class="gallery">
          <div class="thumbs">${views.map((v, i) => `<button class="thumb ${v.piece ? "piece" : ""} ${i ? "" : "on"}" data-v="${i}" aria-label="Show ${esc(v.label)}"><img src="${v.src}" alt=""><small>${esc(v.label)}</small></button>`).join("")}</div>
          <div class="stage" id="stage"><img src="${p.image}" alt="${esc(p.name)}"><span class="stage-label" id="stageLabel">The look</span></div>
        </div>
        <div class="info">
          <div class="eyebrow">${esc(p.category)}${p.badge ? " · " + esc(p.badge) : ""}</div>
          <h1>${esc(p.name)}</h1>
          <div class="price">${money(p.price)}</div>
          <div class="tax">Complete 4-piece set · Free worldwide shipping</div>
          <p style="color:var(--muted);margin:0">${esc(p.description)}</p>
          <div class="opt-label"><span>Size</span><button type="button" id="sizeGuideBtn">Size guide</button></div>
          <div class="sizes" id="sizes">${p.sizes.map(s => `<button class="size" data-size="${s}" aria-pressed="false">${s}</button>`).join("")}</div>
          <div class="opt-label"><span>Quantity</span></div>
          <div class="qty"><button id="qm" aria-label="Decrease quantity">−</button><span id="qv">1</span><button id="qp" aria-label="Increase quantity">+</button></div>
          <div class="buy-row"><button class="btn btn-dark" id="addBtn">Add to bag</button><button class="btn btn-gold" id="buyBtn">Buy now</button></div>
          <div class="err" id="pdErr" role="alert"></div>
          <div class="desc"><h3>Description</h3><ul>
            ${p.pieces.map(x => `<li><svg class="icon"><use href="#i-chev"/></svg><span><b>${esc(x.type)}:</b> ${esc(x.description)}</span></li>`).join("")}
            <li><svg class="icon"><use href="#i-chev"/></svg><span><b>Fabric:</b> ${esc(p.fabric)}</span></li>
            <li><svg class="icon"><use href="#i-chev"/></svg><span><b>Colour:</b> ${esc(p.colour)}</span></li>
            <li><svg class="icon"><use href="#i-chev"/></svg><span>Free shipping worldwide · Delivery in 5–7 days</span></li>
          </ul></div>
          <details class="acc" id="sizeGuide"><summary>Size guide</summary>
            <table class="sizes-t"><tr><th>Size</th><th>Bust (in)</th><th>Waist (in)</th><th>Coat length (in)</th></tr>
            <tr><td>XS</td><td>32</td><td>26</td><td>40</td></tr><tr><td>S</td><td>34</td><td>28</td><td>41</td></tr><tr><td>M</td><td>36</td><td>30</td><td>42</td></tr><tr><td>L</td><td>39</td><td>33</td><td>43</td></tr><tr><td>XL</td><td>42</td><td>36</td><td>44</td></tr></table></details>
          <details class="acc"><summary>Care</summary><p>Dry clean the coat or jacket. Hand wash the inner and hijab in cold water and dry flat. Steam on low heat.</p></details>
          <details class="acc"><summary>Shipping and exchange</summary><p>Free worldwide shipping, delivered in 5–7 business days. Exchange any size or colour within 7 days of delivery. <a href="#/page/returns" style="color:var(--teal);text-decoration:underline">Read the policy</a></p></details>
        </div></div>
      ${p.related.length ? `<section class="section" style="padding-top:20px"><div class="sec-head"><div class="eyebrow">Complete your wardrobe</div><h2>You may also like</h2><div class="rule"></div></div><div class="grid">${p.related.map(card).join("")}</div></section>` : ""}
    </div>`;
    const stage = $("#stage"), err = $("#pdErr");
    $$(".thumb").forEach(t => t.onclick = () => {
      const v = views[+t.dataset.v];
      $$(".thumb").forEach(x => x.classList.toggle("on", x === t));
      const img = document.createElement("img"); img.src = v.src; img.alt = v.piece ? `${p.name}: ${v.label}` : p.name;
      if (v.piece) img.className = "piece";
      img.classList.add("enter");
      stage.querySelectorAll("img").forEach(o => setTimeout(() => o.remove(), 700));
      stage.insertBefore(img, $("#stageLabel"));
      $("#stageLabel").textContent = v.piece ? v.label : "The look";
    });
    $$(".size").forEach(b => b.onclick = () => { size = b.dataset.size; err.textContent = ""; $$(".size").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); });
    $("#qm").onclick = () => { qty = Math.max(1, qty - 1); $("#qv").textContent = qty; };
    $("#qp").onclick = () => { qty = Math.min(5, qty + 1); $("#qv").textContent = qty; };
    $("#sizeGuideBtn").onclick = () => { const d = $("#sizeGuide"); d.open = true; d.scrollIntoView({ behavior: "smooth", block: "center" }); };
    const add = async (btn) => {
      if (!size) { err.textContent = "Please choose a size first."; $("#sizes").animate?.([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 300 }); return false; }
      btn.disabled = true;
      addToCart(p.slug, size, qty);
      await bagAnimation(p.thumbnail, stage);
      paintCount(true); btn.disabled = false;
      toast(`<b>${esc(p.name)}</b> (${size}) added to your bag`);
      return true;
    };
    $("#addBtn").onclick = e => add(e.currentTarget);
    $("#buyBtn").onclick = async e => { if (await add(e.currentTarget)) location.hash = "#/checkout"; };
  }

  async function viewCheckout() {
    await loadProducts();
    cleanCart();
    if (!cart.length) {
      main.innerHTML = `<div class="content" style="text-align:center"><img src="/assets/brand/symbol-deep.png" alt="" style="width:80px;margin:0 auto 16px"><h1 class="serif" style="font-weight:500;font-size:44px;margin:0">Your bag is empty</h1><p>Add a set to your bag to check out.</p><a class="btn btn-dark" href="#/shop">Shop the collection</a></div>`;
      return;
    }
    const saved = store.get("hv_ship", {});
    const f = (id, label, type = "text", full = false, extra = "") => `<div class="field ${full ? "full" : ""}"><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${type}" value="${esc(saved[id] || "")}" ${extra}><span class="msg"></span></div>`;
    main.innerHTML = `<section class="page-hero glass" style="padding:44px 0 34px"><div class="wrap"><div class="eyebrow" style="color:var(--mint)">Secure checkout</div><h1 style="font-size:46px">Checkout</h1></div></section>
      <div class="wrap"><form class="checkout" id="coForm" novalidate style="margin-top:34px">
        <div>
          <div class="panel"><h2>Contact and shipping</h2><p class="sub">We'll send your order updates to this email.</p>
            <div class="fields">${f("full_name", "Full name", "text", true, 'autocomplete="name"')}${f("email", "Email", "email", false, 'autocomplete="email"')}${f("phone", "Phone", "tel", false, 'autocomplete="tel"')}
            ${f("address", "Street address", "text", true, 'autocomplete="street-address"')}${f("city", "City", "text", false, 'autocomplete="address-level2"')}${f("postal_code", "Postal code", "text", false, 'autocomplete="postal-code"')}
            <div class="field full"><label for="country">Country</label><select id="country" name="country">${["United Kingdom", "United States", "Canada", "Australia", "United Arab Emirates", "Saudi Arabia", "Qatar", "Pakistan", "Malaysia", "Germany", "France", "Turkey"].map(c => `<option ${saved.country === c ? "selected" : ""}>${c}</option>`).join("")}</select><span class="msg"></span></div></div></div>
          <div class="panel"><h2>Payment</h2><p class="sub">Cash on delivery isn't available. Pay by card from your demo wallet.</p>
            <div class="pay-method"><span class="dot"></span><div><b style="font-weight:500">Credit or debit card</b><small>Charged to your Hijabiverse demo wallet</small></div></div>
            <div class="demo-note"><svg class="icon" style="flex:none;color:#B08A3E"><use href="#i-lock"/></svg><div>This is a portfolio demo. Only the demo card works and no real money is taken. <button type="button" id="fillDemo">Use demo card</button></div></div>
            <div class="fields">
              <div class="field full"><label for="card_name">Name on card</label><input id="card_name" autocomplete="off"><span class="msg"></span></div>
              <div class="field full"><label for="card_number">Card number</label><input id="card_number" inputmode="numeric" placeholder="4242 4242 4242 4242" maxlength="19" autocomplete="off"><span class="msg"></span></div>
              <div class="field"><label for="card_exp">Expiry (MM/YY)</label><input id="card_exp" inputmode="numeric" placeholder="12/29" maxlength="5" autocomplete="off"><span class="msg"></span></div>
              <div class="field"><label for="card_cvc">CVC</label><input id="card_cvc" inputmode="numeric" placeholder="123" maxlength="4" autocomplete="off"><span class="msg"></span></div>
            </div></div>
        </div>
        <div><div class="sticky">
          <div class="wallet-card glass"><div class="lbl">Demo wallet balance</div><div class="bal">${money(wallet.balance)}</div><div class="after">After this order: <b>${money(wallet.balance - cartTotal())}</b></div></div>
          <div class="panel"><h2 style="font-size:24px;margin-bottom:10px">Order summary</h2>
            ${cart.map(l => { const p = bySlug[l.slug]; return `<div class="sum-line"><img src="${p.thumbnail}" alt=""><div><div class="nm">${esc(p.name)}</div><div class="meta">Size ${esc(l.size)} · Qty ${l.qty}</div></div><b style="font-weight:500">${money(p.price * l.qty)}</b></div>`; }).join("")}
            <div class="row" style="margin-top:14px"><span>Subtotal</span><span>${money(cartTotal())}</span></div>
            <div class="row"><span>Shipping</span><span>Free</span></div>
            <div class="row total"><span>Total</span><span>${money(cartTotal())}</span></div>
            <button class="btn btn-gold btn-block" id="placeBtn" type="submit" style="margin-top:18px">Pay ${money(cartTotal())}</button>
            <div class="alert bad" id="coErr" role="alert"></div>
          </div></div></div>
      </form></div>`;
    const num = $("#card_number"), exp = $("#card_exp");
    num.oninput = () => { num.value = num.value.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim(); };
    exp.oninput = () => { let v = exp.value.replace(/\D/g, "").slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + "/" + v.slice(2); exp.value = v; };
    $("#fillDemo").onclick = () => { $("#card_name").value = $("#full_name").value || "Demo Customer"; num.value = "4242 4242 4242 4242"; exp.value = "12/29"; $("#card_cvc").value = "123"; $$("#coForm .field").forEach(x => x.classList.remove("bad")); };
    $$("#coForm input,#coForm select").forEach(i => i.addEventListener("input", () => { const fl = i.closest(".field"); fl.classList.remove("bad"); fl.querySelector(".msg").textContent = ""; }));
    $("#coForm").onsubmit = async e => {
      e.preventDefault();
      const v = id => $("#" + id).value.trim();
      const errs = {};
      if (v("full_name").length < 2) errs.full_name = "Enter your full name";
      if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(v("email"))) errs.email = "Enter a valid email";
      const pd = v("phone").replace(/\D/g, ""); if (pd.length < 7 || pd.length > 15) errs.phone = "Enter a valid phone number";
      if (v("address").length < 5) errs.address = "Enter your street address";
      if (v("city").length < 2) errs.city = "Enter your city";
      if (v("postal_code").length < 3) errs.postal_code = "Enter your postal code";
      if (v("card_name").length < 2) errs.card_name = "Enter the name on the card";
      const cn = v("card_number").replace(/\D/g, "");
      if (cn.length !== 16) errs.card_number = "Enter the 16-digit card number";
      else if (!["4242424242424242", "5555555555554444"].includes(cn)) errs.card_number = "Demo store: use 4242 4242 4242 4242";
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(v("card_exp"))) errs.card_exp = "Use MM/YY";
      else { const [m, y] = v("card_exp").split("/").map(Number), now = new Date(); if (2000 + y < now.getFullYear() || (2000 + y === now.getFullYear() && m < now.getMonth() + 1)) errs.card_exp = "Card has expired"; }
      if (!/^\d{3,4}$/.test(v("card_cvc"))) errs.card_cvc = "3 or 4 digits";
      $$("#coForm .field").forEach(fl => { const id = fl.querySelector("input,select").id; fl.classList.toggle("bad", !!errs[id]); fl.querySelector(".msg").textContent = errs[id] || ""; });
      const errBox = $("#coErr"); errBox.classList.remove("show");
      if (Object.keys(errs).length) { $(`#${Object.keys(errs)[0]}`).focus(); return; }
      const ship = { full_name: v("full_name"), email: v("email"), phone: v("phone"), address: v("address"), city: v("city"), country: v("country"), postal_code: v("postal_code") };
      store.set("hv_ship", ship);
      const btn = $("#placeBtn"); btn.disabled = true; btn.textContent = "Processing payment…";
      try {
        const order = await api("/checkout", { method: "POST", body: JSON.stringify({
          wallet_token: wallet.token, shipping: ship,
          card: { name: v("card_name"), number: cn, expiry: v("card_exp"), cvc: v("card_cvc") },
          items: cart.map(l => ({ slug: l.slug, size: l.size, quantity: l.qty })) }) });
        wallet = order.wallet; store.set("hv_wallet", wallet); paintWallet();
        const orders = store.get("hv_orders", []); orders.unshift(order); store.set("hv_orders", orders.slice(0, 30));
        cart = []; saveCart();
        location.hash = "#/order/" + order.order_id;
      } catch (ex) {
        errBox.textContent = ex.message; errBox.classList.add("show");
        if (ex.status === 401) { await resetWallet(); errBox.textContent = "Your demo wallet was refreshed. Please press Pay again."; }
        btn.disabled = false; btn.textContent = "Pay " + money(cartTotal());
      }
    };
  }

  function receipt(o) {
    return `<div class="panel receipt">
      <div class="row"><span>Order number</span><b style="font-weight:500">${esc(o.order_id)}</b></div>
      <div class="row"><span>Placed</span><span>${new Date(o.placed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span></div>
      <div class="row"><span>Ship to</span><span>${esc(o.ship_to.name)}, ${esc(o.ship_to.city)}, ${esc(o.ship_to.country)}</span></div>
      <div class="row"><span>Paid with</span><span>Card ending ${esc(o.card_last4)} · demo wallet</span></div>
      <div class="row"><span>Estimated delivery</span><span>${esc(o.estimated_delivery)}</span></div>
      <div style="margin-top:12px">${o.lines.map(l => `<div class="sum-line"><img src="${l.image}" alt=""><div><div class="nm">${esc(l.name)}</div><div class="meta">Size ${esc(l.size)} · Qty ${l.quantity} · ${money(l.unit_price)}</div></div><b style="font-weight:500">${money(l.line_total)}</b></div>`).join("")}</div>
      <div class="row" style="margin-top:12px"><span>Shipping</span><span>Free</span></div>
      <div class="row total"><span>Total paid</span><span>${money(o.total)}</span></div></div>`;
  }
  function viewOrder(id) {
    const o = store.get("hv_orders", []).find(x => x.order_id === id);
    if (!o) return viewNotFound();
    main.innerHTML = `<div class="wrap"><div class="success">
      <div class="tick"><svg class="icon"><use href="#i-check"/></svg></div>
      <div class="eyebrow">Payment successful</div><h1>Thank you for your order</h1>
      <p style="color:var(--muted)">Your look is being wrapped in Hijabiverse tissue and ribbon. A confirmation would be sent to your email in a live store.</p>
      <div class="wallet-card glass" style="text-align:left;margin-top:24px"><div class="lbl">Demo wallet</div><div class="bal">${money(o.wallet.balance)}</div><div class="after">${money(o.total)} was deducted for this order</div></div>
      ${receipt(o)}
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:10px"><a class="btn btn-dark" href="#/shop">Continue shopping</a><a class="btn btn-line" href="#/orders" style="color:var(--ink)">My orders</a></div>
    </div></div>`;
  }
  function viewOrders() {
    const orders = store.get("hv_orders", []);
    main.innerHTML = `<section class="page-hero glass"><div class="wrap"><div class="eyebrow" style="color:var(--mint)">Your account</div><h1>Orders and wallet</h1></div></section>
      <div class="wrap" style="max-width:900px;padding-top:34px;padding-bottom:90px">
        <div class="wallet-card glass" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px">
          <div><div class="lbl">Demo wallet balance</div><div class="bal">${money(wallet ? wallet.balance : 50000)}</div><div class="after">Starts at $50,000.00 · ${wallet ? wallet.orders : 0} orders paid</div></div>
          <button class="btn btn-line" id="resetW" style="color:var(--mint)">Reset wallet</button></div>
        <h2 class="serif" style="font-weight:500;font-size:32px;margin:30px 0 14px">Order history</h2>
        ${orders.length ? orders.map(o => `<a class="order-card" href="#/order/${o.order_id}"><div><b style="font-weight:500">${esc(o.order_id)}</b><div style="font-size:13.5px;color:var(--muted)">${new Date(o.placed_at).toLocaleDateString("en-GB", { dateStyle: "medium" })} · ${o.lines.reduce((a, l) => a + l.quantity, 0)} item(s)</div></div>
          <div class="thumbs-row">${o.lines.slice(0, 4).map(l => `<img src="${l.image}" alt="">`).join("")}</div><b style="font-weight:500;color:var(--teal)">${money(o.total)}</b></a>`).join("")
        : `<div class="empty"><p>No orders yet. Your first look is waiting.</p><a class="btn btn-dark" href="#/shop">Start shopping</a></div>`}
      </div>`;
    $("#resetW").onclick = async () => { if (confirmReset()) { await resetWallet(); viewOrders(); } };
  }
  const confirmReset = () => window.confirm("Reset your demo wallet to $50,000? Your order history stays.");

  const PAGES = {
    about: ["About us", `<p>Hijabiverse was created for women who choose modesty and still want to feel polished, current and completely themselves. The name brings together <em>hijabi</em> and <em>universe</em>: a whole world of style made for you.</p>
      <h2>Complete looks, not single pieces</h2><p>Finding a coat, an inner, trousers and a hijab that truly match can take hours. Every Hijabiverse set arrives complete, styled head to toe in tones that work together, so getting dressed feels calm and easy.</p>
      <h2>Considered fabrics</h2><p>We choose breathable crepes, soft knits, structured suiting and fluid chiffon hijabs that drape beautifully and keep their shape through busy days.</p>
      <h2>Made for everyday and for occasions</h2><p>From workwear blazer sets to velvet festive looks, our collections are designed for the office, travel, family dinners and Eid.</p>`],
    shipping: ["Shipping and delivery", `<ul><li>Free worldwide shipping on every order, with no minimum.</li><li>Orders are dispatched within 1–2 business days.</li><li>Delivery usually takes 5–7 business days after dispatch.</li><li>You'll receive a tracking link by email once your order ships.</li><li>Duties and import taxes, where they apply, are shown before payment and are never a surprise at the door.</li></ul>`],
    returns: ["Return and exchange", `<p>We want you to love your look. If something isn't right, you can exchange it within 7 days of delivery.</p>
      <h2>How to request an exchange</h2><ul><li>Send us a message through the <a href="#/contact" style="color:var(--teal)">contact page</a> with your order number.</li><li>Tell us the new size or colour you'd like.</li><li>Pack the set with all four pieces, unworn, with tags attached, in its original packaging.</li></ul>
      <h2>Conditions</h2><ul><li>Items must be unworn, unwashed and in their original condition.</li><li>Sets are exchanged as complete sets; single pieces can't be swapped on their own.</li><li>Festive and limited pieces can be exchanged for size only.</li></ul>`],
    refund: ["Refund policy", `<p>If an exchange isn't possible, for example when a size is sold out, we'll refund the full amount to your original payment method.</p>
      <ul><li>Refunds are processed within 5 business days after we receive the returned set.</li><li>Damaged or incorrect items are refunded in full, including any return postage.</li><li>Your bank may take a few extra days to show the refund.</li></ul>`],
    payment: ["Payment terms", `<p>This storefront is a portfolio demonstration. Every new visitor receives a <b>$50,000 demo wallet</b>, and orders are paid from that wallet using a demo card.</p>
      <ul><li>Accepted demo cards: 4242 4242 4242 4242 or 5555 5555 5555 4444, any future expiry and any 3-digit CVC.</li><li>Real card numbers are refused by the server and are never stored.</li><li>Cash on delivery is not offered.</li><li>You can reset your demo wallet at any time from the <a href="#/orders" style="color:var(--teal)">Orders and wallet</a> page.</li></ul>`],
    privacy: ["Privacy policy", `<p>We collect only what's needed to deliver your order: your name, email, phone number and shipping address.</p>
      <ul><li>In this demo store, your bag, shipping details, wallet and orders are saved only in your own browser.</li><li>The server checks prices and payment but does not keep a copy of your order.</li><li>We never sell or share your personal information.</li><li>Messages sent through the contact form are used only to reply to you.</li></ul>`],
  };
  function viewPage(key) {
    const pg = PAGES[key]; if (!pg) return viewNotFound();
    document.title = `${pg[0]} — Hijabiverse`;
    main.innerHTML = `<section class="page-hero glass"><div class="orb" style="width:320px;height:320px;left:-120px;bottom:-200px"></div><div class="wrap" style="position:relative"><div class="eyebrow" style="color:var(--mint)">Hijabiverse</div><h1>${pg[0]}</h1></div></section><div class="content">${pg[1]}</div>`;
  }
  function viewContact() {
    main.innerHTML = `<section class="page-hero glass"><div class="wrap"><div class="eyebrow" style="color:var(--mint)">We're here to help</div><h1>Contact us</h1></div></section>
      <div class="content" style="max-width:1000px"><div class="contact-grid">
        <div><h2 style="margin-top:0">Get in touch</h2><p>Questions about sizing, an order or an exchange? Send us a message and the Hijabiverse team will reply by email.</p>
          <p><b style="font-weight:500">Based in</b><br>Karachi, Pakistan</p><p><b style="font-weight:500">Replies</b><br>Monday to Saturday, within one business day</p></div>
        <form class="panel" id="ctForm" novalidate>
          <div class="fields"><div class="field full"><label for="ct_name">Your name</label><input id="ct_name" autocomplete="name"><span class="msg"></span></div>
          <div class="field full"><label for="ct_email">Email</label><input id="ct_email" type="email" autocomplete="email"><span class="msg"></span></div>
          <div class="field full"><label for="ct_msg">Message</label><textarea id="ct_msg"></textarea><span class="msg"></span></div></div>
          <input id="ct_web" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button class="btn btn-dark btn-block" id="ctBtn" style="margin-top:8px">Send message</button>
          <div class="alert" id="ctOut" role="status"></div></form></div></div>`;
    $("#ctForm").onsubmit = async e => {
      e.preventDefault();
      const n = $("#ct_name").value.trim(), em = $("#ct_email").value.trim(), m = $("#ct_msg").value.trim();
      const errs = {}; if (n.length < 2) errs.ct_name = "Enter your name"; if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(em)) errs.ct_email = "Enter a valid email"; if (m.length < 10) errs.ct_msg = "Write at least 10 characters";
      $$("#ctForm .field").forEach(fl => { const id = fl.querySelector("input,textarea").id; fl.classList.toggle("bad", !!errs[id]); fl.querySelector(".msg").textContent = errs[id] || ""; });
      if (Object.keys(errs).length) return;
      const btn = $("#ctBtn"), out = $("#ctOut"); btn.disabled = true; btn.textContent = "Sending…";
      try {
        await api("/contact", { method: "POST", body: JSON.stringify({ name: n, email: em, message: m, website: $("#ct_web").value }) });
        out.className = "alert show"; out.style.cssText = "background:#E8F5F0;color:#0B4A42;border:1px solid #BFE3D6";
        out.textContent = "Thank you! Your message has been received. We'll reply to you by email soon."; $("#ctForm").reset();
      } catch (ex) { out.className = "alert bad show"; out.style.cssText = ""; out.textContent = ex.message; }
      btn.disabled = false; btn.textContent = "Send message";
    };
  }

  /* ---------------- private inbox (store owner only) ---------------- */
  const KEY = "hv_admin";
  function viewInbox() {
    document.title = "Inbox — Hijabiverse";
    let key = ""; try { key = localStorage.getItem(KEY) || ""; } catch { /* storage unavailable */ }
    if (!key) return inboxLogin();
    inboxList(key);
  }
  function inboxLogin(err = "") {
    main.innerHTML = `<section class="page-hero glass"><div class="wrap"><div class="eyebrow" style="color:var(--mint)">Store owner</div><h1>Inbox</h1></div></section>
      <div class="content" style="max-width:440px"><form class="panel" id="inForm" novalidate>
        <div class="field full"><label for="in_key">Password</label><input id="in_key" type="password" autocomplete="current-password"></div>
        <button class="btn btn-dark btn-block" id="inBtn" style="margin-top:8px">Open inbox</button>
        <div class="alert bad${err ? " show" : ""}" id="inOut" role="status">${esc(err)}</div></form></div>`;
    $("#in_key").focus();
    $("#inForm").onsubmit = e => {
      e.preventDefault(); const k = $("#in_key").value.trim(); if (!k) return;
      try { localStorage.setItem(KEY, k); } catch { /* storage unavailable */ }
      inboxList(k);
    };
  }
  async function inboxList(key) {
    main.innerHTML = `<section class="page-hero glass"><div class="wrap"><div class="eyebrow" style="color:var(--mint)">Store owner</div><h1>Inbox</h1></div></section>
      <div class="content" style="max-width:860px"><div class="inbox-bar"><span id="inCount">Loading messages…</span>
        <span><button class="btn btn-line btn-sm" id="inRefresh">Refresh</button> <button class="btn btn-line btn-sm" id="inOutBtn">Log out</button></span></div>
        <div id="inList"></div></div>`;
    $("#inRefresh").onclick = () => inboxList(key);
    $("#inOutBtn").onclick = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } inboxLogin(); };
    let items;
    try { items = await api("/inbox", { headers: { "X-Admin-Key": key } }); }
    catch (e) {
      if (e.status === 401) { try { localStorage.removeItem(KEY); } catch { /* ignore */ } return inboxLogin("Wrong password. Please try again."); }
      $("#inCount").textContent = e.message; return;
    }
    $("#inCount").textContent = items.length ? `${items.length} message${items.length > 1 ? "s" : ""}` : "No messages yet";
    $("#inList").innerHTML = items.map(m => {
      const when = new Date(m.received_at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
      const mail = `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: Your message to Hijabiverse")}&body=${encodeURIComponent(`Hi ${m.name},\n\n\n\n— Hijabiverse\n\n> ${m.message.replace(/\n/g, "\n> ")}`)}`;
      return `<article class="panel msg-card" data-id="${esc(m.id)}"><div class="msg-head"><div><div class="msg-name">${esc(m.name)}</div>
          <a class="msg-mail" href="${mail}">${esc(m.email)}</a></div><time>${esc(when)}</time></div>
        <p class="msg-text">${esc(m.message)}</p>
        <div class="msg-actions"><a class="btn btn-dark btn-sm" href="${mail}">Reply</a><button class="btn btn-line btn-sm" data-del>Delete</button></div></article>`;
    }).join("");
    $$("#inList [data-del]").forEach(b => b.onclick = async () => {
      const card = b.closest(".msg-card"); if (!confirm("Delete this message?")) return;
      b.disabled = true;
      try { await api("/inbox/" + card.dataset.id, { method: "DELETE", headers: { "X-Admin-Key": key } }); card.remove();
        const left = $$("#inList .msg-card").length; $("#inCount").textContent = left ? `${left} message${left > 1 ? "s" : ""}` : "No messages yet"; }
      catch (e) { b.disabled = false; toast(esc(e.message)); }
    });
  }
  function viewNotFound() {
    main.innerHTML = `<div class="content" style="text-align:center"><img src="/assets/brand/symbol-deep.png" alt="" style="width:80px;margin:0 auto 16px"><h1 class="serif" style="font-weight:500;font-size:44px;margin:0">Page not found</h1><p>The page you're looking for has moved or doesn't exist.</p><a class="btn btn-dark" href="#/">Back to home</a></div>`;
  }
  function viewError() {
    main.innerHTML = `<div class="content" style="text-align:center"><h1 class="serif" style="font-weight:500;font-size:40px;margin:0">We couldn't load the store</h1><p>Please check your connection and try again.</p><button class="btn btn-dark" onclick="location.reload()">Try again</button></div>`;
  }

  /* ---------------- router ---------------- */
  async function route() {
    clearInterval(slideTimer); closePanels();
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, query = ""] = raw.split("?");
    const params = new URLSearchParams(query);
    const parts = path.split("/").filter(Boolean);
    document.title = "Hijabiverse — Modest fashion for the modern hijabi";
    $$(".nav a").forEach(a => a.classList.toggle("active", (parts[0] === "shop" && (params.get("cat") || "shop") === a.dataset.nav)));
    try {
      if (!parts.length) await viewHome();
      else if (parts[0] === "shop") await viewShop(params);
      else if (parts[0] === "product") await viewProduct(decodeURIComponent(parts[1] || ""));
      else if (parts[0] === "checkout") await viewCheckout();
      else if (parts[0] === "order") viewOrder(parts[1]);
      else if (parts[0] === "orders") viewOrders();
      else if (parts[0] === "page") viewPage(parts[1]);
      else if (parts[0] === "contact") viewContact();
      else if (parts[0] === "inbox") viewInbox();
      else viewNotFound();
    } catch (e) { console.error(e); viewError(); }
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", route);

  (async () => {
    paintCount(); paintWallet();
    try { await ensureWallet(); } catch (e) { console.error(e); }
    route();
    loadProducts().then(cleanCart).catch(() => { /* shown when the bag is opened */ });
  })();
})();
