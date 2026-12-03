import { loadProducts } from "../lib/catalog.mjs";
import { quote } from "../../public/pricing.js";

export default async (req) => {
  const fail = (error, status = 400) => Response.json({ error }, { status });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return fail("Checkout is not set up yet.", 500);
  let q;
  let products;
  try { products = await loadProducts(key); }
  catch (e) { console.error(e.message); return fail("Checkout could not start. Please contact us.", 502); }
  try { const b = await req.json(); q = quote(b.items, products, b.delivery); }
  catch (e) { return fail(e.message); }

  const origin = new URL(req.url).origin;
  const f = new URLSearchParams({ mode: "payment", success_url: `${origin}/?paid=1`, cancel_url: `${origin}/#shop`, "phone_number_collection[enabled]": "true" });
  const lines = [...q.lines, { name: `${q.taxName} (${q.rate}%)`, cents: q.tax, qty: 1 }];
  lines.forEach((l, i) => {
    f.set(`line_items[${i}][price_data][currency]`, "cad");
    f.set(`line_items[${i}][price_data][product_data][name]`, l.name);
    f.set(`line_items[${i}][price_data][unit_amount]`, l.cents);
    f.set(`line_items[${i}][quantity]`, l.qty);
  });
  const s = "shipping_options[0][shipping_rate_data]";
  f.set(`${s}[type]`, "fixed_amount");
  f.set(`${s}[display_name]`, q.label);
  f.set(`${s}[fixed_amount][amount]`, q.shipping);
  f.set(`${s}[fixed_amount][currency]`, "cad");
  f.set("metadata[delivery]", q.label);
  f.set("payment_intent_data[metadata][delivery]", q.label);
  if (q.address) {
    const { name, ...a } = q.address;
    f.set("payment_intent_data[shipping][name]", name);
    for (const [k, v] of Object.entries(a)) if (v) f.set(`payment_intent_data[shipping][address][${k}]`, v);
  }
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: f });
  const data = await r.json();
  if (!r.ok) { console.error(data.error?.message); return fail("Checkout could not start. Please contact us.", 502); }
  return Response.json({ url: data.url });
};

export const config = { path: "/api/checkout" };
