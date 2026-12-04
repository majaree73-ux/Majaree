// Reads your products from Stripe.
const CATEGORIES = ["Sarees", "Anarkali", "Kurtha/Suits", "Menswear", "Accessories"];

export async function loadProducts(key) {
  const out = [];
  let after = "";
  do {
    const u = new URL("https://api.stripe.com/v1/products");
    u.searchParams.set("active", "true");
    u.searchParams.set("limit", "100");
    u.searchParams.append("expand[]", "data.default_price");
    if (after) u.searchParams.set("starting_after", after);
    const r = await fetch(u, { headers: { Authorization: `Bearer ${key}` } });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || "Stripe error");
    for (const p of d.data) {
      const m = Object.fromEntries(Object.entries(p.metadata || {}).map(([k, v]) => [k.trim().toLowerCase(), v.trim()]));
      const category = CATEGORIES.find(c => c.toLowerCase() === m.category?.toLowerCase());
      const price = p.default_price;
      if (!category || !price?.active || price.currency !== "cad" || price.type !== "one_time" || !price.unit_amount) continue;
      const sizes = (m.sizes || "").split(",").map(s => s.trim()).filter(Boolean);
      out.push({ id: p.id, name: p.name, description: p.description || "", category, price: price.unit_amount / 100, sizes: sizes.length ? sizes : ["One size"], image: p.images?.[0] || "", photos: (m.photos || "").split(",").map(s => s.trim()).filter(Boolean).map(f => "/images/" + encodeURIComponent(f)) });
    }
    after = d.has_more ? d.data.at(-1).id : "";
  } while (after);
  return out;
}
