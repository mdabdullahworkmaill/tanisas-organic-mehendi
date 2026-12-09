import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, Check, ChevronDown, Flower2, Heart, Home, Leaf, Menu, Minus,
  Plus, Search, ShoppingBag, Sparkles, X, Truck, ShieldCheck, MessageCircle,
  Headphones, UserRound, Grid2X2, PackageCheck, Instagram
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "./supabase";

const FALLBACK_PRODUCTS = [{
  id: "8f99ed14-d5e4-4cbc-8cae-504943150ca0",
  name_bn: "অর্গানিক মেহেদি কোন",
  name_en: "Organic Mehendi Cone",
  description_bn: "প্রাকৃতিক উপাদানে তৈরি মেহেদি।",
  description_en: "A natural mehendi cone for beautiful designs.",
  price: 100, stock_quantity: 10, is_active: true, is_featured: true, image_url: ""
}];

const CATEGORIES = [
  { bn: "মেহেদি কোন", en: "Mehendi Cones", icon: "cone", tone: "sage" },
  { bn: "অর্গানিক মেহেদি", en: "Organic Mehendi", icon: "leaf", tone: "cream" },
  { bn: "বিউটি প্রোডাক্টস", en: "Beauty Products", icon: "beauty", tone: "pink" },
  { bn: "স্কিনকেয়ার", en: "Skincare", icon: "skin", tone: "sage" },
  { bn: "হেয়ার কেয়ার", en: "Hair Care", icon: "hair", tone: "cream" },
  { bn: "গিফট প্যাক", en: "Gift Packs", icon: "gift", tone: "pink" }
];

const money = (n) => `৳${Number(n || 0).toLocaleString("en-US")}`;

function Brand({ footer = false }) {
  return <a className={`brand ${footer ? "brand-footer" : ""}`} href="#home" aria-label="Tanisa's Organic Mehendi">
    <span className="brand-emblem"><Leaf size={footer ? 23 : 31}/><i /></span>
    <span className="brand-copy"><b>Tanisa's</b><strong>Organic Mehendi</strong><small>Natural Beauty • Pure Henna • Trusted Quality</small></span>
  </a>;
}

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
  const [activeCategory, setActiveCategory] = useState("");
  const [wishlist, setWishlist] = useState([]);
  const [form, setForm] = useState({
    customer_name: "", customer_phone: "", customer_email: "",
    district_id: "", full_address: "", payment_method: "cod", customer_note: ""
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
        else setProducts([]);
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

  function flash(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  }
  function add(product) {
    setCart(old => {
      const found = old.find(x => x.id === product.id);
      if (found) return old.map(x => x.id === product.id
        ? { ...x, quantity: Math.min(x.quantity + 1, Number(product.stock_quantity)) } : x);
      return [...old, { ...product, quantity: 1 }];
    });
    flash(t("কার্টে যোগ হয়েছে", "Added to cart"));
  }
  function changeQty(id, delta) {
    setCart(old => old.map(x => x.id === id
      ? { ...x, quantity: Math.max(1, Math.min(x.quantity + delta, Number(x.stock_quantity))) } : x));
  }
  function remove(id) { setCart(old => old.filter(x => x.id !== id)); }
  function update(k, v) { setForm(old => ({ ...old, [k]: v })); }
  function toggleWish(id) {
    setWishlist(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
    flash(wishlist.includes(id) ? t("উইশলিস্ট থেকে সরানো হয়েছে", "Removed from wishlist") : t("উইশলিস্টে যোগ হয়েছে", "Added to wishlist"));
  }

  async function placeOrder(e) {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      flash(t("অর্ডার চালু করতে Supabase সংযোগ প্রয়োজন।", "Connect Supabase to enable orders."));
      return;
    }
    if (!cart.length) return;
    if (!selectedZone) {
      flash(t("জেলা ও উপজেলা নির্বাচন করুন।", "Select your delivery area."));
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
        p_payment_method: "cod",
        p_items: cart.map(x => ({ product_id: x.id, quantity: x.quantity })),
        p_preferred_language: language,
        p_customer_note: form.customer_note || null
      });
      if (error) throw error;
      if (!data?.success) throw new Error("Order was not confirmed.");
      setCart([]);
      setCheckoutOpen(false);
      window.alert(`${t("অর্ডার নম্বর", "Order number")}: ${data.order_number}\n${t("ট্র্যাকিং টোকেন", "Tracking token")}: ${data.tracking_token}\n${t("মোট", "Total")}: ${money(data.total)}\n\n${t("ট্র্যাকিং টোকেনটি নিরাপদে সংরক্ষণ করুন।", "Keep your tracking token private.")}`);
      setForm({ customer_name:"", customer_phone:"", customer_email:"", district_id:"", full_address:"", payment_method:"cod", customer_note:"" });
      flash(t("অর্ডার সফলভাবে গ্রহণ করা হয়েছে।", "Your order has been placed."));
    } catch (err) {
      console.error(err);
      flash(err.message || t("অর্ডার সম্পন্ন হয়নি। আবার চেষ্টা করুন।", "Order failed. Please try again."));
    } finally { setBusy(false); }
  }

  const categoryIcon = (icon) => {
    if (icon === "gift") return <Sparkles/>;
    if (icon === "beauty" || icon === "skin") return <Flower2/>;
    if (icon === "hair") return <Leaf/>;
    return <Leaf/>;
  };

  return <div className="app">
    <div className="announcement">
      <span><Leaf size={14}/>{t("১০০% প্রাকৃতিক সৌন্দর্যের যত্ন", "Natural beauty, thoughtfully cared for")}</span>
      <span><Truck size={17}/>{t("সারা দেশে ডেলিভারি", "Delivery across Bangladesh")}</span>
      <span><ShieldCheck size={16}/>{t("নিরাপদ অর্ডার", "Secure ordering")}</span>
    </div>

    <header className="header">
      <Brand/>
      <label className="header-search"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("পণ্য খুঁজুন...", "Search products...")}/><button aria-label="Search"><Search size={20}/></button></label>
      <div className="header-tools">
        <button className="tool-btn" onClick={()=>flash(t(`উইশলিস্টে ${wishlist.length}টি পণ্য`, `${wishlist.length} wishlist items`))}><Heart/><span>{t("পছন্দ", "Wishlist")}</span><i>{wishlist.length}</i></button>
        <button className="tool-btn" onClick={()=>setCartOpen(true)}><ShoppingBag/><span>{t("কার্ট", "Cart")}</span><i>{cartCount}</i></button>
        <button className="language-btn" onClick={()=>setLanguage(bn?"en":"bn")}>{bn?"বাংলা | English":"English | বাংলা"}</button>
      </div>
    </header>

    <nav className="main-nav">
      <a className="nav-active" href="#home"><Home size={16}/>{t("হোম","Home")}</a>
      <a href="#categories">{t("শপ","Shop")} <ChevronDown size={14}/></a>
      <a href="#story">{t("আমাদের সম্পর্কে","About Us")}</a>
      <a href="#reviews">{t("রিভিউ","Reviews")}</a>
      <a href="#faq">{t("FAQ","FAQ")}</a>
      <a href="#contact">{t("যোগাযোগ","Contact")}</a>
      <a className="track-link" href="#contact"><PackageCheck size={17}/>{t("অর্ডার ট্র্যাক","Track Order")}</a>
      <a className="whatsapp-nav" href="#contact"><MessageCircle size={18}/>{t("WhatsApp-এ অর্ডার","Order on WhatsApp")}</a>
    </nav>

    <main>
      <section className="hero" id="home">
        <div className="hero-bg-leaves">❧</div>
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={14}/>{t("তানিসার অর্গানিক মেহেদিতে স্বাগতম","WELCOME TO TANISA'S ORGANIC MEHENDI")}</div>
          <h1>{t("প্রকৃতির রঙে\nসাজুক তোমার\nপ্রতিটি মুহূর্ত।","Natural Mehendi\nfor Timeless Beauty")}</h1>
          <p>{t("বিশুদ্ধতার যত্নে তৈরি অর্গানিক মেহেদি—সৌন্দর্য, ঐতিহ্য আর ভালোবাসার এক কোমল প্রকাশ।","A thoughtful celebration of natural beauty, tradition and the art of mehendi.")}</p>
          <a className="gold-btn" href="#categories">{t("শপিং শুরু করুন","Shop Now")} <ArrowRight size={17}/></a>
          <div className="hero-points"><span><Leaf/>{t("প্রকৃতি অনুপ্রাণিত","Nature inspired")}</span><span><ShieldCheck/>{t("যত্নে প্রস্তুত","Made with care")}</span></div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo" style={{ backgroundImage: "url(/hero-mehendi.webp)", backgroundSize: "cover", backgroundPosition: "center" }}/>
          <div className="hero-seal"><Leaf size={25}/><b>100%</b><strong>{t("প্রাকৃতিক","Organic")}</strong><small>MEHENDI</small></div>
          <div className="hero-note"><small>01 / 03</small><b>{t("ঐতিহ্যের নতুন ছোঁয়া","A modern touch of tradition")}</b></div>
          <span className="hero-flower flower-a">✳</span><span className="hero-flower flower-b">✿</span>
        </div>
      </section>

      <section className="category-section" id="categories">
        <div className="category-grid">
          {CATEGORIES.map((c,i)=><button key={c.en} className={`category-card ${c.tone}`} onClick={()=>{setActiveCategory(c.en);document.getElementById("shop")?.scrollIntoView({behavior:"smooth"});}}>
            <span className={`category-art art-${i}`}>{categoryIcon(c.icon)}</span>
            <b>{bn?c.bn:c.en}</b>
          </button>)}
        </div>
      </section>

      <section className="trust-strip">
        <div><Leaf/><span><b>{t("প্রাকৃতিক যত্ন","Natural care")}</b><small>{t("প্রতিটি প্রস্তুতিতে যত্ন","Care in every preparation")}</small></span></div>
        <div><Truck/><span><b>{t("দ্রুত ডেলিভারি","Reliable delivery")}</b><small>{t("এলাকাভেদে চার্জ প্রযোজ্য","Area-based delivery fee")}</small></span></div>
        <div><ShieldCheck/><span><b>{t("নিরাপদ অর্ডার","Secure ordering")}</b><small>{t("ক্যাশ অন ডেলিভারি","Cash on delivery")}</small></span></div>
        <div><Headphones/><span><b>{t("যোগাযোগ সহায়তা","Customer support")}</b><small>{t("প্রয়োজনে আমাদের জানান","We're here to help")}</small></span></div>
      </section>

      <section className="section shop-section" id="shop">
        <div className="section-heading">
          <div><div className="eyebrow">{t("তোমার জন্য বাছাই করা","CURATED FOR YOU")}</div><h2>{t("আমাদের জনপ্রিয় পণ্য","Our Popular Products")}</h2><p>{t("প্রাকৃতিক সৌন্দর্যের যত্নে বেছে নাও তোমার পছন্দের পণ্য।","Explore our current collection of natural beauty essentials.")}</p></div>
          <label className="searchbox"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("পণ্য খুঁজুন","Search products")}/></label>
        </div>
        {!isSupabaseConfigured && <div className="setup-note"><span>!</span>{t("প্রিভিউ মোড: লাইভ পণ্য ও অর্ডার চালু করতে Netlify-তে Supabase URL এবং anon public key যুক্ত করতে হবে।","Preview mode: add your Supabase URL and anon public key in Netlify to load live products and enable checkout.")}</div>}
        {loading ? <div className="loading">{t("পণ্য লোড হচ্ছে…","Loading products…")}</div> :
          <div className="product-grid">{filtered.map(p=><article className="product-card" key={p.id}>
            <div className="product-photo">
              {p.image_url ? <img src={p.image_url} alt={bn?p.name_bn:p.name_en}/> : <div className="product-placeholder"><Leaf size={48}/><span>TANISA'S</span><small>ORGANIC MEHENDI</small></div>}
              {p.is_featured && <span className="product-tag">{t("জনপ্রিয়","FEATURED")}</span>}
              <button className={`wish-btn ${wishlist.includes(p.id)?"wished":""}`} onClick={()=>toggleWish(p.id)} aria-label="Wishlist"><Heart size={18}/></button>
              <button className="quick-add" onClick={()=>add(p)} aria-label="Add to cart"><Plus size={19}/></button>
            </div>
            <div className="product-info"><small>{t("অর্গানিক কালেকশন","ORGANIC COLLECTION")}</small><h3>{bn?p.name_bn:p.name_en}</h3><p>{bn?p.description_bn:p.description_en}</p><div className="product-bottom"><b>{money(p.price)}</b><button onClick={()=>add(p)}><ShoppingBag size={14}/>{t("কার্টে যোগ করুন","Add to Cart")}</button></div></div>
          </article>)}</div>}
        {!loading && filtered.length===0 && <p className="empty">{t("এখনো কোনো পণ্য পাওয়া যায়নি।","No products are available right now.")}</p>}
      </section>

      <section className="promo-grid">
        <div className="promo-card promo-natural"><div className="promo-orbit">✿</div><small>{t("প্রকৃতির কাছ থেকে","A GIFT FROM NATURE")}</small><h2>{t("প্রাকৃতিক সৌন্দর্যের\nনতুন অভিজ্ঞতা","A naturally\nbeautiful ritual")}</h2><a href="#shop">{t("পণ্য দেখুন","Explore")} <ArrowRight size={15}/></a></div>
        <div className="promo-card promo-order"><div><small>{t("সহজে অর্ডার করুন","A SIMPLE WAY TO ORDER")}</small><h2>{t("তোমার পছন্দের\nমেহেদি, এক ক্লিকেই","Your favourite\nmehendi, made simple")}</h2><a href="#contact">{t("যোগাযোগ করুন","Get in touch")} <ArrowRight size={15}/></a></div><MessageCircle className="promo-chat"/></div>
      </section>

      <section className="story" id="story">
        <div className="story-art"><div className="story-photo"></div><span className="story-seal"><Leaf size={23}/>{t("প্রকৃতির অনুপ্রেরণা","INSPIRED BY NATURE")}</span></div>
        <div className="story-copy"><div className="eyebrow">{t("আমাদের গল্প","OUR PHILOSOPHY")}</div><h2>{t("সৌন্দর্য থাকুক\nসহজ, স্বাভাবিক।","Beauty in its\nmost natural form.")}</h2><p>{t("Tanisa's Organic Mehendi—ঐতিহ্যবাহী মেহেদির সৌন্দর্যকে যত্ন ও আধুনিকতার সঙ্গে তুলে ধরার একটি ছোট্ট প্রয়াস।","Tanisa's Organic Mehendi is a small effort to celebrate the timeless beauty of mehendi with care and a thoughtful, modern spirit.")}</p><a href="#contact" className="text-link">{t("আমাদের সঙ্গে কথা বলুন","Talk to us")} <ArrowRight size={16}/></a></div>
      </section>

      <section className="bottom-cta" id="contact">
        <div><div className="eyebrow">{t("তোমার পছন্দ, আমাদের যত্ন","A LITTLE CARE IN EVERY ORDER")}</div><h2>{t("তোমার পরের সুন্দর মুহূর্তের সঙ্গী হোক মেহেদি।","Let mehendi be part of your next beautiful moment.")}</h2><p>{t("অর্ডার বা পণ্য সম্পর্কে জানতে আমাদের সঙ্গে যোগাযোগ করো।","Contact us to learn more about products and ordering.")}</p></div>
        <a className="light-btn" href="#shop"><MessageCircle size={17}/>{t("পণ্য দেখুন","Browse products")}</a>
      </section>
    </main>

    <footer><Brand footer/><p>© {new Date().getFullYear()} Tanisa's Organic Mehendi. {t("সর্বস্বত্ব সংরক্ষিত।","All rights reserved.")}</p><a href="#home">{t("উপরে ফিরে যান ↑","Back to top ↑")}</a></footer>

    <nav className="mobile-bottom">
      <a href="#home"><Home/><span>{t("হোম","Home")}</span></a>
      <a href="#categories"><Grid2X2/><span>{t("শপ","Shop")}</span></a>
      <button onClick={()=>flash(t(`উইশলিস্টে ${wishlist.length}টি পণ্য`,`${wishlist.length} wishlist items`))}><Heart/><span>{t("পছন্দ","Wishlist")}</span></button>
      <button onClick={()=>setCartOpen(true)} className="mobile-cart"><ShoppingBag/><i>{cartCount}</i><span>{t("কার্ট","Cart")}</span></button>
      <a href="#contact"><UserRound/><span>{t("যোগাযোগ","Contact")}</span></a>
    </nav>

    {notice && <div className="toast" role="status">{notice}<button onClick={()=>setNotice("")}><X size={15}/></button></div>}

    {cartOpen && <div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setCartOpen(false)}><aside className="drawer">
      <div className="drawer-head"><div><small>{t("তোমার নির্বাচন","YOUR SELECTION")}</small><h2>{t("শপিং ব্যাগ","Shopping bag")} ({cartCount})</h2></div><button className="icon-btn" onClick={()=>setCartOpen(false)}><X/></button></div>
      {cart.length===0 ? <div className="empty-cart"><ShoppingBag size={35}/><p>{t("তোমার কার্ট এখনো খালি।","Your bag is currently empty.")}</p><button className="primary-btn" onClick={()=>setCartOpen(false)}>{t("শপিং চালিয়ে যাও","Continue shopping")}</button></div> :
      <><div className="cart-items">{cart.map(x=><div className="cart-item" key={x.id}><div className="mini-product"><Leaf/></div><div className="cart-desc"><b>{bn?x.name_bn:x.name_en}</b><small>{money(x.price)}</small><div className="qty"><button onClick={()=>changeQty(x.id,-1)}><Minus size={13}/></button><span>{x.quantity}</span><button onClick={()=>changeQty(x.id,1)}><Plus size={13}/></button></div></div><button className="remove" onClick={()=>remove(x.id)}>{t("বাদ দিন","Remove")}</button></div>)}</div><div className="drawer-total"><div><span>{t("সাবটোটাল","Subtotal")}</span><b>{money(subtotal)}</b></div><small>{t("ডেলিভারি চার্জ চেকআউটে যোগ হবে।","Delivery fee is calculated at checkout.")}</small><button className="primary-btn full" onClick={()=>{setCartOpen(false);setCheckoutOpen(true)}}>{t("চেকআউট করুন","Proceed to checkout")} <ArrowRight size={17}/></button></div></>}
    </aside></div>}

    {checkoutOpen && <div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setCheckoutOpen(false)}><section className="checkout-modal">
      <div className="drawer-head"><div><small>{t("অর্ডার সম্পন্ন করুন","COMPLETE YOUR ORDER")}</small><h2>{t("Guest Checkout","Guest Checkout")}</h2></div><button className="icon-btn" onClick={()=>setCheckoutOpen(false)}><X/></button></div>
      <form onSubmit={placeOrder} className="checkout-form">
        <label>{t("আপনার নাম","Full name")}<input required minLength="2" maxLength="100" value={form.customer_name} onChange={e=>update("customer_name",e.target.value)} placeholder={t("নাম লিখুন","Enter your name")}/></label>
        <label>{t("মোবাইল নম্বর","Phone number")}<input required value={form.customer_phone} onChange={e=>update("customer_phone",e.target.value)} placeholder="01XXXXXXXXX"/></label>
        <label>{t("ইমেইল (ঐচ্ছিক)","Email (optional)")}<input type="email" value={form.customer_email} onChange={e=>update("customer_email",e.target.value)} placeholder="name@example.com"/></label>
        <label>{t("জেলা ও উপজেলা","District & upazila")}<select required value={form.district_id} onChange={e=>update("district_id",e.target.value)}><option value="">{t("এলাকা নির্বাচন করুন","Choose your area")}</option>{zones.map(z=><option key={z.id} value={z.id}>{bn?`${z.district_bn} — ${z.upazila_bn}`:`${z.district_en} — ${z.upazila_en}`} ({money(z.delivery_fee)})</option>)}</select></label>
        <label>{t("সম্পূর্ণ ঠিকানা","Full address")}<textarea required minLength="5" maxLength="500" value={form.full_address} onChange={e=>update("full_address",e.target.value)} placeholder={t("বাড়ি, রাস্তা, এলাকা ইত্যাদি লিখুন","House, road, area and other details")}/></label>
        <label>{t("পেমেন্ট পদ্ধতি","Payment method")}<select value="cod" disabled><option value="cod">{t("ক্যাশ অন ডেলিভারি","Cash on delivery")}</option></select><small className="payment-hint">{t("অনলাইন পেমেন্ট সংযুক্ত হলে bKash/Nagad অপশন চালু হবে।","Online payment options will be enabled after gateway integration.")}</small></label>
        <label>{t("ডেলিভারি নোট (ঐচ্ছিক)","Delivery note (optional)")}<textarea value={form.customer_note} onChange={e=>update("customer_note",e.target.value)} placeholder={t("বিশেষ নির্দেশনা থাকলে লিখুন","Any special instructions")}/></label>
        <div className="order-summary"><div><span>{t("পণ্যের মূল্য","Subtotal")}</span><b>{money(subtotal)}</b></div><div><span>{t("ডেলিভারি চার্জ","Delivery fee")}</span><b>{selectedZone?money(deliveryFee):"—"}</b></div><div className="grand"><span>{t("সর্বমোট","Total")}</span><b>{money(total)}</b></div></div>
        <button className="primary-btn full" disabled={busy || !cart.length}>{busy?t("অর্ডার হচ্ছে…","Placing order…"):t("অর্ডার নিশ্চিত করুন","Confirm order")} <ArrowRight size={17}/></button>
        <p className="secure-note"><ShieldCheck size={14}/>{t("অ্যাকাউন্ট ছাড়াই অর্ডার করা যাবে।","No account required to order.")}</p>
      </form>
    </section></div>}
  </div>;
}
