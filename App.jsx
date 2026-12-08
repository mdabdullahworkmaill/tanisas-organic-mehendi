import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, Check, ChevronDown, Flower2, Leaf, Menu, Minus, Plus,
  Search, ShoppingBag, Sparkles, X, Truck, ShieldCheck, MessageCircle
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "./supabase";

const FALLBACK_PRODUCTS = [
  {
    id: "8f99ed14-d5e4-4cbc-8cae-504943150ca0",
    name_bn: "অর্গানিক মেহেদি কোন",
    name_en: "Organic Mehendi Cone",
    description_bn: "প্রাকৃতিক উপাদানে তৈরি মেহেদি।",
    description_en: "A natural mehendi cone for beautiful designs.",
    price: 100, stock_quantity: 10, is_active: true, is_featured: true,
    image_url: ""
  }
];
const money = (n) => `৳${Number(n || 0).toLocaleString("en-US")}`;

export default function App() {
  const [products, setProducts] = useState(FALLBACK_PRODUCTS);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState("bn");
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    customer_name: "", customer_phone: "", customer_email: "",
    district_id: "", full_address: "", payment_method: "cod",
    customer_note: ""
  });

  const bn = language === "bn";
  const t = (b, e) => bn ? b : e;
  const cartCount = cart.reduce((s, x) => s + x.quantity, 0);
  const subtotal = cart.reduce((s, x) => s + x.price * x.quantity, 0);
  const selectedZone = zones.find(z => z.id === form.district_id);
  const deliveryFee = selectedZone ? Number(selectedZone.delivery_fee) : 0;
  const total = subtotal + deliveryFee;

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!isSupabaseConfigured) { setLoading(false); return; }
      try {
        const [p, z] = await Promise.all([
          supabase.from("products")
            .select("id,name_bn,name_en,description_bn,description_en,price,stock_quantity,is_active,is_featured,product_images(image_url,sort_order)")
            .eq("is_active", true).gt("stock_quantity", 0).order("created_at", { ascending: false }),
          supabase.from("delivery_zones")
            .select("id,district_bn,district_en,upazila_bn,upazila_en,delivery_fee")
            .eq("is_active", true).order("district_en")
        ]);
        if (p.error) throw p.error;
        if (z.error) throw z.error;
        if (!alive) return;
        if (p.data?.length) setProducts(p.data.map(x => ({
          ...x, image_url: x.product_images?.slice().sort((a,b)=>a.sort_order-b.sort_order)[0]?.image_url || ""
        })));
        setZones(z.data || []);
      } catch (e) {
        console.error(e);
        if (alive) setNotice(t("পণ্য বা ডেলিভারি তথ্য লোড করা যায়নি। Supabase সেটিংস যাচাই করুন।", "Could not load products or delivery zones. Check Supabase settings."));
      } finally { if (alive) setLoading(false); }
    }
    load();
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => products.filter(p => {
    const name = bn ? p.name_bn : p.name_en;
    return (name || "").toLowerCase().includes(search.toLowerCase());
  }), [products, search, bn]);

  function add(product) {
    setCart(old => {
      const found = old.find(x => x.id === product.id);
      if (found) return old.map(x => x.id === product.id
        ? { ...x, quantity: Math.min(x.quantity + 1, Number(product.stock_quantity)) } : x);
      return [...old, { ...product, quantity: 1 }];
    });
    setNotice(t("কার্টে যোগ হয়েছে", "Added to cart"));
    setTimeout(() => setNotice(""), 2200);
  }
  function changeQty(id, delta) {
    setCart(old => old.map(x => x.id === id
      ? { ...x, quantity: Math.max(1, Math.min(x.quantity + delta, Number(x.stock_quantity))) } : x));
  }
  function remove(id) { setCart(old => old.filter(x => x.id !== id)); }
  function update(k, v) { setForm(old => ({ ...old, [k]: v })); }

  async function placeOrder(e) {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      setNotice(t("আগে Supabase URL ও anon key সেটআপ করতে হবে।", "Configure your Supabase URL and anon key first."));
      return;
    }
    if (!cart.length) return;
    if (!selectedZone) {
      setNotice(t("জেলা ও উপজেলা নির্বাচন করুন।", "Select your delivery area."));
      return;
    }
    setBusy(true); setNotice("");
    try {
      const { data, error } = await supabase.rpc("create_guest_order", {
        p_customer_name: form.customer_name,
        p_customer_phone: form.customer_phone,
        p_customer_email: form.customer_email || null,
        p_full_address: form.full_address,
        p_delivery_zone_id: selectedZone.id,
        p_payment_method: form.payment_method,
        p_items: cart.map(x => ({ product_id: x.id, quantity: x.quantity })),
        p_preferred_language: language,
        p_customer_note: form.customer_note || null
      });
      if (error) throw error;
      if (!data?.success) throw new Error("Order was not confirmed.");
      setCart([]);
      setCheckoutOpen(false);
      setNotice(t(`অর্ডার সফল! Order: ${data.order_number} — মোট ${money(data.total)}। Tracking Token নিরাপদে সংরক্ষণ করুন।`, `Order successful! Order: ${data.order_number} — Total ${money(data.total)}. Save your tracking token securely.`));
      window.alert(`${t("অর্ডার নম্বর", "Order number")}: ${data.order_number}\n${t("ট্র্যাকিং টোকেন", "Tracking token")}: ${data.tracking_token}\n${t("মোট", "Total")}: ${money(data.total)}\n\n${t("ট্র্যাকিং টোকেনটি নিরাপদে সংরক্ষণ করুন।", "Keep your tracking token private.")}`);
      setForm({ customer_name:"", customer_phone:"", customer_email:"", district_id:"", full_address:"", payment_method:"cod", customer_note:"" });
    } catch (err) {
      console.error(err);
      setNotice(err.message || t("অর্ডার সম্পন্ন হয়নি। আবার চেষ্টা করুন।", "Order failed. Please try again."));
    } finally { setBusy(false); }
  }

  return <div className="app">
    <div className="topline">{t("প্রাকৃতিক মেহেদির সৌন্দর্যে ফুটুক প্রতিটি মুহূর্ত", "Celebrate every moment with the beauty of natural mehendi")}</div>
    <header className="header">
      <a className="brand" href="#home" aria-label="Tanisa's Organic Mehendi home">
        <span className="brand-mark"><Leaf size={23}/></span>
        <span><b>Tanisa's</b><small>ORGANIC MEHENDI</small></span>
      </a>
      <nav className="nav">
        <a href="#home">{t("হোম", "Home")}</a><a href="#shop">{t("শপ", "Shop")}</a>
        <a href="#story">{t("আমাদের গল্প", "Our Story")}</a><a href="#contact">{t("যোগাযোগ", "Contact")}</a>
      </nav>
      <div className="header-actions">
        <button className="lang" onClick={() => setLanguage(bn ? "en" : "bn")}>{bn ? "EN" : "বাংলা"}</button>
        <button className="icon-btn cart-trigger" onClick={() => setCartOpen(true)} aria-label="Open cart">
          <ShoppingBag size={19}/><span>{cartCount}</span>
        </button>
      </div>
    </header>

    <main>
      <section className="hero" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={15}/>{t("প্রকৃতির ছোঁয়ায়", "ROOTED IN NATURE")}</div>
          <h1>{t("প্রকৃতির রঙে\nসাজুক তোমার\nপ্রতিটি মুহূর্ত।", "A little nature,\na touch of art,\na moment to cherish.")}</h1>
          <p>{t("বিশুদ্ধতার যত্নে তৈরি অর্গানিক মেহেদি—সৌন্দর্য, ঐতিহ্য আর ভালোবাসার এক কোমল প্রকাশ।", "Thoughtfully made organic mehendi inspired by nature, tradition and everyday beauty.")}</p>
          <a className="primary-btn" href="#shop">{t("কালেকশন দেখুন", "Explore collection")} <ArrowRight size={17}/></a>
          <div className="hero-notes"><span><Leaf size={15}/> {t("প্রকৃতি অনুপ্রাণিত", "Nature inspired")}</span><span><ShieldCheck size={15}/> {t("যত্নে প্রস্তুত", "Made with care")}</span></div>
        </div>
        <div className="hero-art">
          <div className="hero-image"></div>
          <div className="round-stamp"><span>{t("প্রাকৃতিক", "NATURAL")}</span><Leaf size={22}/><span>{t("সৌন্দর্য", "BEAUTY")}</span></div>
          <div className="hero-caption"><small>01 / 03</small><b>{t("ঐতিহ্যের নতুন ছোঁয়া", "A modern touch of tradition")}</b></div>
        </div>
        <div className="hero-leaf leaf-one">✳</div><div className="hero-leaf leaf-two">❋</div>
      </section>

      <section className="trust-strip">
        <div><Leaf/><span><b>{t("প্রকৃতি অনুপ্রাণিত", "Nature inspired")}</b><small>{t("প্রতিটি প্রস্তুতিতে যত্ন", "Care in every preparation")}</small></span></div>
        <div><Flower2/><span><b>{t("ঐতিহ্য ও সৌন্দর্য", "Tradition & beauty")}</b><small>{t("শিল্পের কোমল প্রকাশ", "A delicate art form")}</small></span></div>
        <div><Truck/><span><b>{t("সারা দেশে ডেলিভারি", "Nationwide delivery")}</b><small>{t("এলাকাভেদে চার্জ প্রযোজ্য", "Area-based delivery fees")}</small></span></div>
      </section>

      <section className="section shop-section" id="shop">
        <div className="section-heading">
          <div><div className="eyebrow">{t("আমাদের পছন্দের কালেকশন", "CURATED FOR YOU")}</div><h2>{t("প্রকৃতির কাছাকাছি", "Made with a natural touch")}</h2><p>{t("তোমার পছন্দের মেহেদি খুঁজে নাও।", "Find the mehendi that feels just right.")}</p></div>
          <label className="searchbox"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("পণ্য খুঁজুন", "Search products")}/></label>
        </div>
        {!isSupabaseConfigured && <div className="setup-note"><span>!</span>{t("এটি প্রিভিউ মোড। লাইভ পণ্য ও অর্ডার চালু করতে Supabase সংযোগ প্রয়োজন।", "Preview mode. Connect Supabase to load live products and enable orders.")}</div>}
        {loading ? <div className="loading">{t("পণ্য লোড হচ্ছে…", "Loading products…")}</div> :
          <div className="product-grid">{filtered.map(p=><article className="product-card" key={p.id}>
            <div className="product-photo">
              {p.image_url ? <img src={p.image_url} alt={bn?p.name_bn:p.name_en}/> : <div className="product-placeholder"><Leaf size={42}/><span>TANISA'S</span></div>}
              {p.is_featured && <span className="product-tag">{t("জনপ্রিয়", "FEATURED")}</span>}
              <button className="quick-add" onClick={()=>add(p)} aria-label="Add to cart"><Plus size={19}/></button>
            </div>
            <div className="product-info"><small>{t("অর্গানিক কালেকশন", "ORGANIC COLLECTION")}</small><h3>{bn?p.name_bn:p.name_en}</h3><p>{bn?p.description_bn:p.description_en}</p><div className="product-bottom"><b>{money(p.price)}</b><button onClick={()=>add(p)}>{t("কার্টে যোগ করুন", "Add to cart")} <ArrowRight size={15}/></button></div></div>
          </article>)}</div>}
        {!loading && filtered.length===0 && <p className="empty">{t("কোনো পণ্য পাওয়া যায়নি।", "No products found.")}</p>}
      </section>

      <section className="story" id="story">
        <div className="story-art"><div className="story-photo"></div><span className="story-seal"><Leaf size={23}/>{t("প্রকৃতির অনুপ্রেরণা", "INSPIRED BY NATURE")}</span></div>
        <div className="story-copy"><div className="eyebrow">{t("আমাদের গল্প", "OUR PHILOSOPHY")}</div><h2>{t("সৌন্দর্য থাকুক\nসহজ, স্বাভাবিক।", "Beauty in its\nmost natural form.")}</h2><p>{t("Tanisa's Organic Mehendi—ঐতিহ্যবাহী মেহেদির সৌন্দর্যকে যত্ন ও আধুনিকতার সঙ্গে তুলে ধরার একটি ছোট্ট প্রয়াস।", "Tanisa's Organic Mehendi is a small effort to celebrate the timeless beauty of mehendi with care and a thoughtful, modern spirit.")}</p><a href="#contact" className="text-link">{t("আমাদের সঙ্গে কথা বলুন", "Talk to us")} <ArrowRight size={16}/></a></div>
      </section>

      <section className="bottom-cta" id="contact">
        <div><div className="eyebrow">{t("তোমার পছন্দ, আমাদের যত্ন", "A LITTLE CARE IN EVERY ORDER")}</div><h2>{t("তোমার পরের সুন্দর মুহূর্তের সঙ্গী হোক মেহেদি।", "Let mehendi be part of your next beautiful moment.")}</h2></div>
        <a className="light-btn" href="https://wa.me/" target="_blank" rel="noreferrer"><MessageCircle size={17}/>{t("WhatsApp-এ যোগাযোগ", "Contact on WhatsApp")}</a>
      </section>
    </main>

    <footer><a className="brand footer-brand" href="#home"><span className="brand-mark"><Leaf size={21}/></span><span><b>Tanisa's</b><small>ORGANIC MEHENDI</small></span></a><p>© {new Date().getFullYear()} Tanisa's Organic Mehendi. {t("সর্বস্বত্ব সংরক্ষিত।", "All rights reserved.")}</p><a href="#home">{t("উপরে ফিরে যান ↑", "Back to top ↑")}</a></footer>

    {notice && <div className="toast" role="status">{notice}<button onClick={()=>setNotice("")}><X size={15}/></button></div>}

    {cartOpen && <div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setCartOpen(false)}><aside className="drawer">
      <div className="drawer-head"><div><small>{t("তোমার নির্বাচন", "YOUR SELECTION")}</small><h2>{t("শপিং ব্যাগ", "Shopping bag")} ({cartCount})</h2></div><button className="icon-btn" onClick={()=>setCartOpen(false)}><X/></button></div>
      {cart.length===0 ? <div className="empty-cart"><ShoppingBag size={35}/><p>{t("তোমার কার্ট এখনো খালি।", "Your bag is currently empty.")}</p><button className="primary-btn" onClick={()=>setCartOpen(false)}>{t("শপিং চালিয়ে যাও", "Continue shopping")}</button></div> :
      <><div className="cart-items">{cart.map(x=><div className="cart-item" key={x.id}><div className="mini-product"><Leaf/></div><div className="cart-desc"><b>{bn?x.name_bn:x.name_en}</b><small>{money(x.price)}</small><div className="qty"><button onClick={()=>changeQty(x.id,-1)}><Minus size={13}/></button><span>{x.quantity}</span><button onClick={()=>changeQty(x.id,1)}><Plus size={13}/></button></div></div><button className="remove" onClick={()=>remove(x.id)}>{t("বাদ দিন", "Remove")}</button></div>)}</div><div className="drawer-total"><div><span>{t("সাবটোটাল", "Subtotal")}</span><b>{money(subtotal)}</b></div><small>{t("ডেলিভারি চার্জ চেকআউটে যোগ হবে।", "Delivery fee is calculated at checkout.")}</small><button className="primary-btn full" onClick={()=>{setCartOpen(false);setCheckoutOpen(true)}}>{t("চেকআউট করুন", "Proceed to checkout")} <ArrowRight size={17}/></button></div></>}
    </aside></div>}

    {checkoutOpen && <div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setCheckoutOpen(false)}><section className="checkout-modal">
      <div className="drawer-head"><div><small>{t("অর্ডার সম্পন্ন করুন", "COMPLETE YOUR ORDER")}</small><h2>{t("Guest Checkout", "Guest Checkout")}</h2></div><button className="icon-btn" onClick={()=>setCheckoutOpen(false)}><X/></button></div>
      <form onSubmit={placeOrder} className="checkout-form">
        <label>{t("আপনার নাম", "Full name")}<input required minLength="2" maxLength="100" value={form.customer_name} onChange={e=>update("customer_name",e.target.value)} placeholder={t("নাম লিখুন", "Enter your name")}/></label>
        <label>{t("মোবাইল নম্বর", "Phone number")}<input required value={form.customer_phone} onChange={e=>update("customer_phone",e.target.value)} placeholder="01XXXXXXXXX"/></label>
        <label>{t("ইমেইল (ঐচ্ছিক)", "Email (optional)")}<input type="email" value={form.customer_email} onChange={e=>update("customer_email",e.target.value)} placeholder="name@example.com"/></label>
        <label>{t("জেলা ও উপজেলা", "District & upazila")}<select required value={form.district_id} onChange={e=>update("district_id",e.target.value)}><option value="">{t("এলাকা নির্বাচন করুন", "Choose your area")}</option>{zones.map(z=><option key={z.id} value={z.id}>{bn?`${z.district_bn} — ${z.upazila_bn}`:`${z.district_en} — ${z.upazila_en}`} ({money(z.delivery_fee)})</option>)}</select></label>
        <label>{t("সম্পূর্ণ ঠিকানা", "Full address")}<textarea required minLength="5" maxLength="500" value={form.full_address} onChange={e=>update("full_address",e.target.value)} placeholder={t("বাড়ি, রাস্তা, এলাকা ইত্যাদি লিখুন", "House, road, area and other details")}/></label>
        <label>{t("পেমেন্ট পদ্ধতি", "Payment method")}<select value={form.payment_method} onChange={e=>update("payment_method",e.target.value)}><option value="cod">{t("ক্যাশ অন ডেলিভারি", "Cash on delivery")}</option><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="card">Card</option><option value="online_gateway">Online Gateway</option></select></label>
        <label>{t("ডেলিভারি নোট (ঐচ্ছিক)", "Delivery note (optional)")}<textarea value={form.customer_note} onChange={e=>update("customer_note",e.target.value)} placeholder={t("বিশেষ নির্দেশনা থাকলে লিখুন", "Any special instructions")}/></label>
        <div className="order-summary"><div><span>{t("পণ্যের মূল্য", "Subtotal")}</span><b>{money(subtotal)}</b></div><div><span>{t("ডেলিভারি চার্জ", "Delivery fee")}</span><b>{selectedZone?money(deliveryFee):"—"}</b></div><div className="grand"><span>{t("সর্বমোট", "Total")}</span><b>{money(total)}</b></div></div>
        <button className="primary-btn full" disabled={busy || !cart.length}>{busy?t("অর্ডার হচ্ছে…","Placing order…"):t("অর্ডার নিশ্চিত করুন","Confirm order")} <ArrowRight size={17}/></button>
        <p className="secure-note"><ShieldCheck size={14}/>{t("অ্যাকাউন্ট ছাড়াই অর্ডার করা যাবে।", "No account required to order.")}</p>
      </form>
    </section></div>}
  </div>;
}