import { loadProducts } from "../lib/catalog.mjs";

export default async () => {
  try {
    const products = await loadProducts(process.env.STRIPE_SECRET_KEY);
    return Response.json(products, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (e) {
    console.error(e.message);
    return Response.json({ error: "Products could not be loaded." }, { status: 502 });
  }
};

export const config = { path: "/api/products" };
