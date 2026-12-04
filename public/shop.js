import { quote } from "./pricing.js";
const $ = s => document.querySelector(s), money = c => "$" + (c / 100).toFixed(2);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
let cart = [];
try { cart = JSON.parse(localStorage.getItem("cart")) || []; } catch {}
if (new URLSearchParams(location.search).get("paid")) { cart = []; $("#msg").textContent = "Thank you! Your order has been received."; }
let products = [], loaded = false;
try {
  const r = await fetch("/api/products");
  if (!r.ok) throw new Error();
  products = await r.json(); loaded = true;
} catch { $("#msg").textContent = "Products could not be loaded. Please refresh the page."; }
if (loaded) cart = cart.filter(i => products.some(p => p.id === i.id && p.sizes.includes(i.size)));

// Add your WhatsApp number with country code, digits only, for example "14165550123".
const WHATSAPP = "";
if (WHATSAPP) {
  const w = el("a", "WhatsApp us", "wa"); w.href = `https://wa.me/${WHATSAPP}`; w.target = "_blank"; w.rel = "noopener";
  document.body.append(w);
}

function photo(p, src, cls) {
  if (!src) return el("div", "Photo coming soon", "ph");
  const img = el("img", "", cls); img.src = src; img.alt = p.name; return img;
}
function buyControls(p) {
  const size = el("select"); size.setAttribute("aria-label", "Size"); p.sizes.forEach(s => size.append(new Option(s)));
  const b = el("button", "Add to cart"); b.type = "button";
  b.onclick = () => {
    const f = cart.find(i => i.id === p.id && i.size === size.value);
    if (f) f.qty = Math.min(20, f.qty + 1); else cart.push({ id: p.id, size: size.value, qty: 1 });
    draw(); b.textContent = "Added"; setTimeout(() => b.textContent = "Add to cart", 900);
  };
  return [size, b];
}
function card(p) {
  const c = el("div", "", "card"), link = el("a"); link.href = `#product-${p.id}`;
  link.append(photo(p, p.image || p.photos?.[0]), el("h3", p.name));
  c.append(link, el("p", `${p.category} · ${money(p.price * 100)}`), ...buyControls(p));
  c.dataset.category = p.category; c.product = p;
  return c;
}
const cards = products.map(card);              // Stripe lists newest first
$("#products").append(...cards);
$("#arrivals").append(...products.slice(0, 4).map(card));
if (!products.length) $("#arrivals").append(el("p", "New pieces coming soon.", "sub"));

function showProduct() {
  if (!location.hash.startsWith("#product-")) return;
  const p = products.find(x => x.id === location.hash.slice(9)), box = $("#detail");
  const back = el("a", "← Back to shop"); back.href = "#shop";
  if (!p) return box.replaceChildren(back, el("p", loaded ? "This item is no longer available." : "Products could not be loaded."));
  const images = [p.image, ...(p.photos || [])].filter(Boolean);
  const gallery = el("div"), main = photo(p, images[0], "main"), thumbs = el("div", "", "thumbs");
  if (images.length > 1) images.forEach((src, n) => {
    const t = el("button"); t.type = "button"; t.setAttribute("aria-label", `Photo ${n + 1}`);
    t.append(photo(p, src)); t.onclick = () => main.src = src; thumbs.append(t);
  });
  gallery.append(main, thumbs);
  const info = el("div"), guide = el("a", "Size Guide"); guide.href = "#size-guide";
  info.append(el("h1", p.name), el("p", `${p.category} · ${money(p.price * 100)} CAD`), el("p", p.description, "desc"), ...buyControls(p));
  const links = el("p"), cartLink = el("a", "View cart"); cartLink.href = "#cart"; links.append(guide, " · ", cartLink); info.append(links);
  const grid = el("div", "", "detail"); grid.append(gallery, info);
  box.replaceChildren(back, grid);
  document.title = `${p.name} | Majaree`;
}
addEventListener("hashchange", showProduct);
showProduct();

// Each category has its own page: #shop-sarees, #shop-anarkali and so on.
const PAGES = { sarees: "Sarees", anarkali: "Anarkali", kurtha: "Kurtha/Suits", menswear: "Menswear", jewellery: "Accessories" };
const note = $("#filter");
function showPage() {
  const key = location.hash.replace("#shop-", ""), category = location.hash.startsWith("#shop-") ? PAGES[key] : "";
  const words = $("#search").value.trim().toLowerCase(), sort = $("#sort").value;
  const ordered = sort === "new" ? cards : [...cards].sort((a, b) => (a.product.price - b.product.price) * (sort === "low" ? 1 : -1));
  $("#products").append(...ordered);
  let n = 0;
  for (const c of cards) {
    const p = c.product, match = `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(words);
    c.hidden = (!!category && p.category !== category) || !match; if (!c.hidden) n++;
  }
  const title = key === "jewellery" ? "Jewellery" : category;
  $("#shop h2").textContent = title || "Shop";
  $("#shop .sub").textContent = category ? "Explore our latest pieces." : "Add your favourites and check out together.";
  note.hidden = !loaded || n > 0;
  note.textContent = words ? "No products match your search." : category ? "New pieces coming soon. Message us to ask about stock." : "New pieces coming soon.";
}
addEventListener("hashchange", () => { $("#search").value = ""; showPage(); });
$("#search").oninput = showPage;
$("#sort").onchange = showPage;
showPage();
const delivery = () => Object.fromEntries(new FormData($("#order")));
function draw() {
  try { localStorage.setItem("cart", JSON.stringify(cart)); } catch {}
  $("#count").textContent = cart.reduce((s, i) => s + i.qty, 0);
  $("#items").replaceChildren(...cart.map((i, n) => {
    const p = products.find(x => x.id === i.id) || { name: "Item", price: 0 }, row = el("li", `${p.name}, ${i.size} × ${i.qty}  ${money(p.price * i.qty * 100)} `);
    const x = el("button", "Remove"); x.type = "button"; x.onclick = () => { cart.splice(n, 1); draw(); }; row.append(x); return row;
  }));
  const d = delivery(), pickup = d.method === "pickup";
  $("#address").hidden = pickup; $("#address").disabled = pickup;
  try {
    const q = quote(cart, products, d);
    $("#totals").textContent = `Subtotal ${money(q.subtotal)} · ${q.label} ${money(q.shipping)} · ${q.taxName} ${money(q.tax)} · Total ${money(q.total)}`;
  } catch (e) { $("#totals").textContent = cart.length ? "Enter your delivery details to see the total." : "Your cart is empty."; }
}
$("#order").oninput = draw;
$("#order").onsubmit = async e => {
  e.preventDefault(); const btn = $("#pay"); $("#msg").textContent = "";
  try {
    const body = { items: cart, delivery: delivery() }; quote(body.items, products, body.delivery); btn.disabled = true;
    const r = await fetch("/api/checkout", { method: "POST", body: JSON.stringify(body) });
    const data = await r.json(); if (!r.ok) throw new Error(data.error);
    location.href = data.url;
  } catch (err) { $("#msg").textContent = err.message || "Something went wrong."; btn.disabled = false; }
};
draw();
