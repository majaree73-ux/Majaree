// Shipping fees and tax. Used by both the cart and the checkout function.
const LOCAL = ["toronto","north york","etobicoke","east york","york","brampton","mississauga","vaughan","woodbridge","maple","concord","kleinburg"];
const HST = { ON: 13, NS: 14, NB: 15, NL: 15, PE: 15 };           // all others: 5% GST
const POSTAL = { A:["NL"],B:["NS"],C:["PE"],E:["NB"],G:["QC"],H:["QC"],J:["QC"],K:["ON"],L:["ON"],M:["ON"],N:["ON"],P:["ON"],R:["MB"],S:["SK"],T:["AB"],V:["BC"],X:["NT","NU"],Y:["YT"] };

export function quote(items, products, d) {
  if (!Array.isArray(items) || !items.length) throw new Error("Your cart is empty.");
  const lines = items.map(i => {
    const p = products.find(x => x.id === i.id);
    if (!p || p.soldOut || !p.sizes.includes(i.size)) throw new Error("An item in your cart is no longer available. Please remove it.");
    if (!Number.isInteger(i.qty) || i.qty < 1 || i.qty > 20) throw new Error("Quantity must be from 1 to 20.");
    return { name: `${p.name} (${p.id}, ${i.size})`, cents: Math.round(p.price * 100), qty: i.qty };
  });
  const subtotal = lines.reduce((s, l) => s + l.cents * l.qty, 0);
  let shipping = 0, label = "Local pickup", province = "ON", address = null;
  if (d?.method !== "pickup") {
    const t = k => String(d?.[k] ?? "").trim().slice(0, 100);
    const postal = t("postal").toUpperCase().replace(/\s/g, "");
    province = t("province");
    if (!t("name") || !t("line1") || !t("city")) throw new Error("Please fill in your name and address.");
    if (!/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(postal) || !POSTAL[postal[0]]?.includes(province)) throw new Error("Please check your postal code and province.");
    const city = t("city").toLowerCase();
    const scarborough = postal.startsWith("M1");
    if (province !== "ON") { shipping = 2000; label = "Rest of Canada"; }
    else if (LOCAL.includes(city) && /^[LM]/.test(postal) && !scarborough) { shipping = 1000; label = "Local area delivery"; }
    else { shipping = 1500; label = "Rest of Ontario"; }
    address = { name: t("name"), line1: t("line1"), line2: t("line2"), city: t("city"), state: province, postal_code: postal, country: "CA" };
  }
  const rate = HST[province] ?? 5;
  const tax = Math.round((subtotal + shipping) * rate / 100);
  return { lines, subtotal, shipping, label, rate, taxName: HST[province] ? "HST" : "GST", tax, total: subtotal + shipping + tax, address };
}
