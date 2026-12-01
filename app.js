/* ══════════════════════════════════════════════════════════
   Atelier Nord — storefront behaviour
   ══════════════════════════════════════════════════════════ */
(() => {
  "use strict";

  const money = (n) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD" });

  const FREE_SHIPPING = 150;
  const STORAGE_KEY = "atelier-nord-bag";

  /* ── catalogue ─────────────────────────────────────────── */
  const PRODUCTS = [
    {
      id: "terra-lamp",
      name: "Terra Table Lamp",
      category: "Lighting",
      price: 189,
      sub: "Clay · linen shade",
      note: "Thrown by hand in Jutland. The shade is unbleached linen, so it warms as it ages.",
      img: "assets/img/lamp.png",
      badge: "New",
    },
    {
      id: "facet-chair",
      name: "Facet Oak Chair",
      category: "Seating",
      price: 340,
      sub: "Solid oak · paper cord",
      note: "A single plank of oak, steam-bent and finished with nothing but soap.",
      img: "assets/img/chair.png",
    },
    {
      id: "ripple-vase",
      name: "Ripple Vase",
      category: "Ceramics",
      price: 74,
      sub: "Stoneware · matte",
      note: "Ripples are pressed in while the clay is still soft — no two are alike.",
      img: "assets/img/vase.png",
    },
    {
      id: "lumen-pendant",
      name: "Lumen Pendant",
      category: "Lighting",
      price: 215,
      compareAt: 260,
      sub: "Opal glass · brass",
      note: "Mouth-blown opal glass on a brass cord. Dimmable, warm, unobtrusive.",
      img: "assets/img/pendant.png",
      badge: "Sale",
    },
    {
      id: "shell-bowl",
      name: "Shell Bowl",
      category: "Ceramics",
      price: 58,
      sub: "Speckled stoneware",
      note: "The glaze pools a little deeper at the base. That is the point.",
      img: "assets/img/bowl.png",
    },
    {
      id: "arc-mirror",
      name: "Arc Mirror",
      category: "Objects",
      price: 295,
      sub: "Pale oak · 60 cm",
      note: "A quiet circle for a hallway. Leans or hangs, both work.",
      img: "assets/img/mirror.png",
    },
    {
      id: "whisper-throw",
      name: "Whisper Throw",
      category: "Textiles",
      price: 128,
      sub: "Chunky wool · oatmeal",
      note: "Woven on a 90-year-old loom in the Faroe Islands from undyed wool.",
      img: "assets/img/throw.png",
      badge: "New",
    },
    {
      id: "pebble-tray",
      name: "Pebble Tray",
      category: "Objects",
      price: 96,
      sub: "Travertine · natural edge",
      note: "Cut from a single block, edges left rough where the stone allows.",
      img: "assets/img/tray.png",
    },
  ];

  const byId = (id) => PRODUCTS.find((p) => p.id === id);

  /* ── dom ───────────────────────────────────────────────── */
  const $ = (sel, root = document) => root.querySelector(sel);
  const grid = $("#grid");
  const resultCount = $("#resultCount");
  const gridEmpty = $("#gridEmpty");
  const cartEl = $("#cart");
  const overlay = $("#overlay");
  const cartCount = $("#cartCount");
  const cartQty = $("#cartQty");
  const cartItems = $("#cartItems");
  const cartSubtotal = $("#cartSubtotal");
  const cartShipping = $("#cartShipping");
  const shipMsg = $("#shipMsg");
  const shipBar = $("#shipBar");
  const toastEl = $("#toast");

  /* ══════════════════════════════════════════════════════
     render catalogue
     ══════════════════════════════════════════════════════ */
  function renderGrid() {
    grid.innerHTML = PRODUCTS.map((p, i) => {
      const badge = p.badge
        ? `<span class="card__badge${p.badge === "Sale" ? " card__badge--sale" : ""}">${p.badge}</span>`
        : "";
      const price = p.compareAt
        ? `<s>${money(p.compareAt)}</s>${money(p.price)}`
        : money(p.price);

      return `
        <article class="card" data-cat="${p.category}" data-reveal style="--d:${i * 60}ms">
          <div class="card__media" data-open="${p.id}">
            <img src="${p.img}" alt="${p.name} — ${p.sub}" width="1024" height="1024" loading="lazy" />
            ${badge}
            <button class="card__add" type="button" data-add="${p.id}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
              <span>Add to bag</span>
            </button>
          </div>
          <div class="card__body">
            <div class="card__top">
              <h3 class="card__name">${p.name}</h3>
              <span class="card__price">${price}</span>
            </div>
            <p class="card__sub">${p.category} · ${p.sub}</p>
          </div>
        </article>`;
    }).join("");

    observeReveals();
  }

  /* ══════════════════════════════════════════════════════
     filters
     ══════════════════════════════════════════════════════ */
  function applyFilter(filter, animate = true) {
    let shown = 0;

    grid.querySelectorAll(".card").forEach((card) => {
      const match = filter === "all" || card.dataset.cat === filter;
      card.classList.toggle("is-hidden", !match);
      card.classList.remove("is-entering");
      if (match) {
        if (animate) {
          card.classList.add("is-visible");
          // restart the stagger on every filter change
          void card.offsetWidth;
          card.classList.add("is-entering");
          card.style.animationDelay = `${shown * 45}ms`;
        }
        shown += 1;
      }
    });

    resultCount.textContent = `${shown} ${shown === 1 ? "piece" : "pieces"}`;
    gridEmpty.hidden = shown > 0;
  }

  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".chip").forEach((c) => {
        c.classList.remove("is-active");
        c.setAttribute("aria-pressed", "false");
      });
      chip.classList.add("is-active");
      chip.setAttribute("aria-pressed", "true");
      applyFilter(chip.dataset.filter);
    });
  });

  /* ══════════════════════════════════════════════════════
     cart
     ══════════════════════════════════════════════════════ */
  let bag = load();

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((line) => byId(line.id) && line.qty > 0)
        .map((line) => ({ id: line.id, qty: Math.min(line.qty, 20) }));
    } catch {
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bag));
    } catch {
      /* storage may be unavailable — the bag still works for this session */
    }
  }

  const totals = () => {
    const qty = bag.reduce((n, l) => n + l.qty, 0);
    const subtotal = bag.reduce((n, l) => n + byId(l.id).price * l.qty, 0);
    return { qty, subtotal };
  };

  function addToBag(id, qty = 1) {
    const line = bag.find((l) => l.id === id);
    if (line) line.qty = Math.min(line.qty + qty, 20);
    else bag.push({ id, qty });
    save();
    renderCart();
    pulseBadge();
    toast(`${byId(id).name} added to bag`);
  }

  function setQty(id, qty) {
    const line = bag.find((l) => l.id === id);
    if (!line) return;
    if (qty <= 0) return removeLine(id);
    line.qty = Math.min(qty, 20);
    save();
    renderCart();
  }

  function removeLine(id) {
    const node = cartItems.querySelector(`[data-line="${id}"]`);
    const commit = () => {
      bag = bag.filter((l) => l.id !== id);
      save();
      renderCart();
    };
    if (node) {
      node.classList.add("is-leaving");
      setTimeout(commit, 260);
    } else {
      commit();
    }
  }

  function renderCart() {
    const { qty, subtotal } = totals();

    cartCount.textContent = qty;
    cartCount.dataset.empty = qty === 0 ? "true" : "false";
    cartQty.textContent = `(${qty})`;
    cartEl.classList.toggle("is-empty", qty === 0);

    cartItems.innerHTML = bag
      .map((line) => {
        const p = byId(line.id);
        return `
          <div class="line" data-line="${p.id}">
            <img class="line__img" src="${p.img}" alt="" width="68" height="68" />
            <div>
              <p class="line__name">${p.name}</p>
              <p class="line__meta">${p.sub}</p>
              <div class="line__qty">
                <button type="button" data-step="-1" data-id="${p.id}" aria-label="Decrease quantity">−</button>
                <span>${line.qty}</span>
                <button type="button" data-step="1" data-id="${p.id}" aria-label="Increase quantity">+</button>
              </div>
            </div>
            <div class="line__right">
              <span class="line__price">${money(p.price * line.qty)}</span>
              <button class="line__remove" type="button" data-remove="${p.id}">Remove</button>
            </div>
          </div>`;
      })
      .join("");

    cartSubtotal.textContent = money(subtotal);

    const remaining = Math.max(0, FREE_SHIPPING - subtotal);
    const pct = Math.min(100, (subtotal / FREE_SHIPPING) * 100);
    shipBar.style.width = `${pct}%`;
    shipBar.classList.toggle("is-full", remaining === 0);

    if (qty === 0) {
      shipMsg.textContent = `Free shipping on orders over ${money(FREE_SHIPPING)}`;
      cartShipping.textContent = "—";
    } else if (remaining === 0) {
      shipMsg.textContent = "Free shipping unlocked ✓";
      cartShipping.textContent = "Free";
    } else {
      shipMsg.textContent = `Add ${money(remaining)} more for free shipping`;
      cartShipping.textContent = money(6);
    }
  }

  function pulseBadge() {
    cartCount.classList.remove("bump");
    void cartCount.offsetWidth;
    cartCount.classList.add("bump");
  }

  /* ══════════════════════════════════════════════════════
     drawer
     ══════════════════════════════════════════════════════ */
  let lastFocus = null;

  function openCart() {
    lastFocus = document.activeElement;
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add("is-open"));
    cartEl.classList.add("is-open");
    cartEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    $("#cartClose").focus();
  }

  function closeCart() {
    overlay.classList.remove("is-open");
    cartEl.classList.remove("is-open");
    cartEl.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    setTimeout(() => {
      if (!cartEl.classList.contains("is-open")) overlay.hidden = true;
    }, 460);
    if (lastFocus) lastFocus.focus();
  }

  /* ══════════════════════════════════════════════════════
     toast
     ══════════════════════════════════════════════════════ */
  let toastTimer;
  function toast(message) {
    toastEl.innerHTML = `<svg viewBox="0 0 24 24" style="width:14px;height:14px" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg><span>${message}</span>`;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2400);
  }

  /* ══════════════════════════════════════════════════════
     reveal + parallax
     ══════════════════════════════════════════════════════ */
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );

  function observeReveals() {
    document.querySelectorAll("[data-reveal]:not(.is-visible)").forEach((el) => {
      revealObserver.observe(el);
    });
  }

  /* gentle parallax on the two large images */
  const parallaxNodes = [...document.querySelectorAll("[data-parallax]")];
  let ticking = false;

  function parallax() {
    const vh = window.innerHeight;
    parallaxNodes.forEach((node) => {
      const img = node.tagName === "IMG" ? node : node.querySelector("img");
      if (!img) return;
      const rect = node.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > vh + 200) return;
      const progress = (rect.top + rect.height / 2 - vh / 2) / vh;
      const depth = Number(node.dataset.parallax) || 0.08;
      img.style.transform = `translate3d(0, ${(progress * depth * 100).toFixed(2)}px, 0) scale(1.06)`;
    });
    ticking = false;
  }

  function onScroll() {
    const header = $("#header");
    header.classList.toggle("is-scrolled", window.scrollY > 12);
    if (!reduceMotion && parallaxNodes.length && !ticking) {
      ticking = true;
      requestAnimationFrame(parallax);
    }
  }

  /* ══════════════════════════════════════════════════════
     events
     ══════════════════════════════════════════════════════ */
  grid.addEventListener("click", (event) => {
    const addBtn = event.target.closest("[data-add]");
    if (addBtn) {
      const label = addBtn.querySelector("span");
      addBtn.classList.add("added");
      label.textContent = "Added";
      addToBag(addBtn.dataset.add);
      setTimeout(() => {
        addBtn.classList.remove("added");
        label.textContent = "Add to bag";
      }, 1400);
      return;
    }

    const media = event.target.closest("[data-open]");
    if (media) {
      const product = byId(media.dataset.open);
      toast(product.note);
    }
  });

  cartItems.addEventListener("click", (event) => {
    const step = event.target.closest("[data-step]");
    if (step) {
      const line = bag.find((l) => l.id === step.dataset.id);
      if (line) setQty(line.id, line.qty + Number(step.dataset.step));
      return;
    }
    const remove = event.target.closest("[data-remove]");
    if (remove) removeLine(remove.dataset.remove);
  });

  $("#cartOpen").addEventListener("click", openCart);
  $("#cartClose").addEventListener("click", closeCart);
  $("#cartBrowse").addEventListener("click", () => {
    closeCart();
    document.querySelector("#collection").scrollIntoView({ behavior: "smooth" });
  });
  overlay.addEventListener("click", closeCart);

  $("#checkout").addEventListener("click", () => {
    toast("This is a demo store — no payment is taken.");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cartEl.classList.contains("is-open")) closeCart();
  });

  $("#signupForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("#email");
    if (!input.checkValidity()) {
      input.focus();
      toast("That email doesn't look quite right.");
      return;
    }
    input.value = "";
    toast("You're on the list. Welcome.");
  });

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    if (!reduceMotion) parallax();
  });

  /* ── boot ──────────────────────────────────────────────── */
  renderGrid();
  applyFilter("all", false);
  renderCart();
  observeReveals();
  onScroll();
  if (!reduceMotion) parallax();
})();
