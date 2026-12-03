import products from "./products.js";
import { quote } from "./pricing.js";
const $ = s => document.querySelector(s), money = c => "$" + (c / 100).toFixed(2);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
let cart = [];
try { cart = JSON.parse(localStorage.getItem("cart")) || []; } catch {}
if (new URLSearchParams(location.search).get("paid")) { cart = []; $("#msg").textContent = "Thank you! Your order has been received."; }
cart = cart.filter(i => products.some(p => p.id === i.id && !p.soldOut && p.sizes.includes(i.size)));

for (const p of products) {
  const card = el("div", "", "card");
  if (p.image) { const img = el("img"); img.src = p.image; img.alt = p.name; card.append(img); }
  else card.append(el("div", "Photo coming soon", "ph"));
  const size = el("select"); size.setAttribute("aria-label", "Size"); p.sizes.forEach(s => size.append(new Option(s)));
  const b = el("button", p.soldOut ? "Sold out" : "Add to cart"); b.disabled = !!p.soldOut;
  b.onclick = () => {
    const f = cart.find(i => i.id === p.id && i.size === size.value);
    if (f) f.qty = Math.min(20, f.qty + 1); else cart.push({ id: p.id, size: size.value, qty: 1 });
    draw(); b.textContent = "Added"; setTimeout(() => b.textContent = "Add to cart", 900);
  };
  card.append(el("h3", p.name), el("p", `${p.category} · ${money(p.price * 100)}`), size, b);
  $("#products").append(card);
}
const delivery = () => Object.fromEntries(new FormData($("#order")));
function draw() {
  try { localStorage.setItem("cart", JSON.stringify(cart)); } catch {}
  $("#count").textContent = cart.reduce((s, i) => s + i.qty, 0);
  $("#items").replaceChildren(...cart.map((i, n) => {
    const p = products.find(x => x.id === i.id), row = el("li", `${p.name}, ${i.size} × ${i.qty}  ${money(p.price * i.qty * 100)} `);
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
